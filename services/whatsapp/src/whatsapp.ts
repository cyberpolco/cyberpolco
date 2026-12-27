import { rmSync } from "node:fs";
import {
  defaultReconnectPolicy,
  generateMessageIDV2,
  isJidBroadcast,
  isJidGroup,
  isJidNewsletter,
  makeCacheableSignalKeyStore,
  makeWASocket,
  useSqliteAuthState,
  type BinaryNode,
  type WAMessage,
  type WASocket,
} from "@whiskeysockets/baileys";
import pino from "pino";
import { isStop, type Message, type SendResult } from "./outbox.ts";

// Silent: the library's own logs can contain message details and phone numbers.
const logger = pino({ level: "silent" });

const CONFIRM_TIMEOUT_MS = 30_000;
// "Refused" in proto.WebMessageInfo.Status.
const STATUS_ERROR = 0;
// 402 = temporarily banned, 406 = banned: retrying only makes it worse.
const BAN_CODES = [402, 406];
const REFUSED_CODES = [403, 411, ...BAN_CODES];
const STOPPED_CODES = [401, 440, ...REFUSED_CODES];
const LOGGED_OUT = 401;

type Events = {
  /** Someone wrote STOP. `chat` is where an answer goes. */
  onStop: (phone: string, chat: string) => void;
  /** Signed out or refused: somebody has to look at the phone. */
  onDisconnected: () => void;
  sentBody: (waId: string) => string | undefined;
};

/**
 * One WhatsApp number, signed in as a linked device. As such it receives all
 * the number's chats: nothing is stored or logged, incoming messages are only
 * compared with "STOP".
 */
export class WhatsApp {
  private readonly dbPath: string;
  private readonly events: Events;
  private sock!: WASocket;
  private closeAuth: () => void = () => {};
  private linked = false;
  private connected = false;
  private qr: string | null = null;
  private unlinking = false;
  // WhatsApp refused the account: stay away until someone unlinks it.
  private refused = false;
  // WhatsApp blocks new chats for a while when it finds an account too active.
  private blockedUntil = 0;
  private readonly waiting = new Map<string, (result: SendResult) => void>();

  constructor(dbPath: string, events: Events) {
    this.dbPath = dbPath;
    this.events = events;
  }

  async start(): Promise<void> {
    const { state, saveCreds, close } = await useSqliteAuthState({ dbPath: this.dbPath, driver: "node:sqlite" });
    this.closeAuth = close;
    this.linked = Boolean(state.creds.me);
    const sock = makeWASocket({
      logger,
      auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, logger) },
      autoConnect: false,
      reconnect: (ctx) => (BAN_CODES.includes(ctx.statusCode ?? 0) ? false : defaultReconnectPolicy(ctx)),
      // Otherwise the company phone stops showing its own notifications.
      markOnlineOnConnect: false,
      syncFullHistory: false,
      shouldSyncHistoryMessage: () => false,
      shouldIgnoreJid: (jid) => Boolean(isJidGroup(jid) || isJidBroadcast(jid) || isJidNewsletter(jid)),
      getMessage: async (key) => {
        const body = key.id ? this.events.sentBody(key.id) : undefined;
        return body ? { conversation: body } : undefined;
      },
    });
    this.sock = sock;

    sock.ev.on("creds.update", saveCreds);
    sock.ev.on("connection.update", (update) => {
      if (update.qr) this.qr = update.qr;
      if (update.reachoutTimeLock) {
        const { isActive, timeEnforcementEnds } = update.reachoutTimeLock;
        this.blockedUntil = isActive ? new Date(timeEnforcementEnds ?? Date.now() + 60 * 60_000).getTime() : 0;
        if (isActive) console.log("WhatsApp limits this number until", new Date(this.blockedUntil).toISOString());
      }
      if (update.connection === "open") {
        console.log("WhatsApp connected");
        this.connected = true;
        this.linked = true;
        this.qr = null;
      }
      if (update.connection === "close") {
        const error = update.lastDisconnect?.error as { output?: { statusCode?: number } } | undefined;
        void this.closed(error?.output?.statusCode ?? 0);
      }
    });
    sock.ev.on("messages.update", (updates) => {
      for (const { key, update } of updates) {
        if (key.id && update.status === STATUS_ERROR) this.waiting.get(key.id)?.("send_failed");
      }
    });
    // "Accepted by the server": Baileys only turns refusals into an event.
    sock.ws.on("CB:ack,class:message", (node: BinaryNode) => {
      if (node.attrs.id && !node.attrs.error) this.waiting.get(node.attrs.id)?.("sent");
    });
    sock.ev.on("messages.upsert", ({ messages, type }) => {
      if (type !== "notify") return;
      for (const message of messages) void this.checkForStop(message);
    });

    // Without a linked phone, wait until someone opens the admin page.
    if (this.linked) this.connect();
  }

  private connect(): void {
    this.sock.connect().catch(() => {
      // The reason arrives through connection.update.
    });
  }

  private async closed(code: number): Promise<void> {
    console.log(`WhatsApp connection closed (${code})`);
    this.connected = false;
    this.qr = null;
    if (!STOPPED_CODES.includes(code)) return;

    const wasLinked = this.linked;
    this.linked = false;
    if (wasLinked && !this.unlinking) this.events.onDisconnected();
    this.refused = REFUSED_CODES.includes(code);
    // These credentials never work again. unlink() resets by itself.
    if (code === LOGGED_OUT && !this.unlinking) await this.reset();
  }

  /** Forgets the session, ready for a new QR code. */
  private async reset(): Promise<void> {
    await this.sock.destroy();
    this.closeAuth();
    for (const suffix of ["", "-wal", "-shm", "-journal"]) rmSync(this.dbPath + suffix, { force: true });
    this.connected = false;
    this.refused = false;
    this.qr = null;
    await this.start();
  }

  /** Asking for the status is what starts showing QR codes: they run out after a few minutes. */
  status(): { linked: boolean; connected: boolean; phone: string | null; qr: string | null } {
    if (!this.linked && !this.refused && !this.unlinking && ["idle", "closed"].includes(this.sock.status)) this.connect();
    const digits = this.sock.user?.id?.split(/[:@]/)[0];
    return { linked: this.linked, connected: this.connected, phone: this.linked && digits ? `+${digits}` : null, qr: this.qr };
  }

  /** False while disconnected or limited: messages wait, up to their hour. */
  canSend(): boolean {
    return this.connected && Date.now() >= this.blockedUntil;
  }

  /** Whether this number has WhatsApp. */
  async exists(phone: string): Promise<boolean> {
    const [found] = (await this.sock.onWhatsApp(phone)) ?? [];
    return Boolean(found?.exists);
  }

  async send(message: Message, sending: (waId: string) => void): Promise<SendResult> {
    const [found] = (await this.sock.onWhatsApp(message.to)) ?? [];
    if (!found?.exists) return "not_on_whatsapp";

    // sendMessage returns before WhatsApp has accepted anything, so wait for that.
    let settle: (result: SendResult) => void = () => {};
    const confirmed = new Promise<SendResult>((resolve) => (settle = resolve));
    const timer = setTimeout(() => settle("unknown"), CONFIRM_TIMEOUT_MS);
    const waId = generateMessageIDV2(this.sock.user?.id);
    this.waiting.set(waId, settle);
    sending(waId);
    try {
      await this.sock.sendMessage(found.jid, { text: message.body }, { messageId: waId });
      return await confirmed;
    } finally {
      clearTimeout(timer);
      this.waiting.delete(waId);
    }
  }

  async reply(chat: string, text: string): Promise<void> {
    await this.sock.sendMessage(chat, { text });
  }

  private async checkForStop({ key, message }: WAMessage): Promise<void> {
    if (key.fromMe || !key.remoteJid) return;
    if (!isStop(message?.conversation ?? message?.extendedTextMessage?.text)) return;
    // WhatsApp often gives an internal "@lid" ID instead of the phone number.
    const jid =
      [key.remoteJid, key.remoteJidAlt].find((j) => j?.endsWith("@s.whatsapp.net")) ??
      (await this.sock.signalRepository.lidMapping.getPNForLID(key.remoteJid));
    const digits = jid?.split(/[:@]/)[0];
    if (digits) this.events.onStop(`+${digits}`, key.remoteJid);
    else console.error("A STOP came from a number WhatsApp didn't reveal");
  }

  async unlink(): Promise<void> {
    if (this.unlinking) return;
    this.unlinking = true;
    try {
      // Without a connection WhatsApp can't be told; the phone still lists the device.
      if (this.connected) await this.sock.logout().catch(() => {});
      await this.reset();
    } finally {
      this.unlinking = false;
    }
  }

  async stop(): Promise<void> {
    await this.sock.destroy();
    this.closeAuth();
  }
}
