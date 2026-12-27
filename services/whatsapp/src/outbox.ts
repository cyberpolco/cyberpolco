import type { DatabaseSync } from "node:sqlite";

export type Message = { id: string; to: string; body: string };
export type Report =
  | { type: "sent"; id: string }
  | { type: "failed"; id: string; reason: string }
  | { type: "stop"; phone: string }
  | { type: "disconnected" };

// "unknown": it left, but WhatsApp never confirmed it. Not reported: the site
// settles it in its daily check, instead of risking a second message now.
export type SendResult = "sent" | "unknown" | "not_on_whatsapp" | "send_failed";

// The site counts on this: it sends an SMS for messages older than 70 minutes.
export const MAX_AGE_MS = 60 * 60_000;
const DAILY_LIMIT = 200;
const REPORT_MAX_AGE_MS = 24 * 60 * 60_000;
// WhatsApp can ask for a message again when a phone couldn't read it.
const KEEP_SENT_MS = 3 * 24 * 60 * 60_000;

/** The messages waiting to go out and the reports waiting to reach the site. Survives restarts. */
export class Outbox {
  private readonly db: DatabaseSync;
  private readonly now: () => number;

  constructor(db: DatabaseSync, now: () => number = Date.now) {
    this.db = db;
    this.now = now;
    db.exec(`
      create table if not exists messages (
        id text primary key, phone text not null, body text not null, state text not null,
        created_at integer not null, wa_id text, done_at integer
      );
      create table if not exists reports (
        n integer primary key autoincrement, report text not null, reply_to text, created_at integer not null
      );
    `);
    // The process stopped halfway through these: they may or may not have
    // gone out, so they aren't sent again.
    db.prepare("update messages set state = 'unknown', done_at = ? where state = 'sending'").run(now());
  }

  /** Safe to repeat: a message already here is left alone. */
  add(message: Message): void {
    this.db
      .prepare("insert or ignore into messages (id, phone, body, state, created_at) values (?, ?, ?, 'queued', ?)")
      .run(message.id, message.to, message.body, this.now());
  }

  counts(): { queued: number; sentToday: number } {
    const startOfDay = new Date(this.now()).setUTCHours(0, 0, 0, 0);
    const queued = this.db.prepare("select count(*) as n from messages where state = 'queued'").get();
    const sent = this.db
      .prepare("select count(*) as n from messages where state in ('sent', 'unknown') and done_at >= ?")
      .get(startOfDay);
    return { queued: Number(queued?.n), sentToday: Number(sent?.n) };
  }

  /** Gives up on messages that waited too long. Runs even while disconnected. */
  expire(): void {
    const old = this.db
      .prepare("select id from messages where state = 'queued' and created_at < ?")
      .all(this.now() - MAX_AGE_MS);
    for (const row of old) this.finish(String(row.id), "expired");
    this.db.prepare("delete from messages where done_at < ?").run(this.now() - KEEP_SENT_MS);
  }

  /** Sends the oldest waiting message, if any. */
  async sendNext(send: (message: Message, sending: (waId: string) => void) => Promise<SendResult>): Promise<void> {
    this.expire();
    const row = this.db.prepare("select * from messages where state = 'queued' order by created_at, rowid limit 1").get();
    if (!row) return;
    const id = String(row.id);
    if (this.counts().sentToday >= DAILY_LIMIT) return this.finish(id, "daily_limit");

    this.db.prepare("update messages set state = 'sending' where id = ?").run(id);
    let result: SendResult;
    try {
      result = await send({ id, to: String(row.phone), body: String(row.body) }, (waId) =>
        this.db.prepare("update messages set wa_id = ? where id = ?").run(waId, id)
      );
    } catch {
      result = "send_failed";
    }
    this.finish(id, result);
  }

  private finish(id: string, result: SendResult | "expired" | "daily_limit"): void {
    const state = result === "sent" || result === "unknown" ? result : "failed";
    this.db.prepare("update messages set state = ?, done_at = ? where id = ?").run(state, this.now(), id);
    if (result === "sent") this.report({ type: "sent", id });
    else if (result !== "unknown") this.report({ type: "failed", id, reason: result });
  }

  /** The text of a message we sent, by WhatsApp's ID for it. */
  sentBody(waId: string): string | undefined {
    const row = this.db.prepare("select body from messages where wa_id = ?").get(waId);
    return row ? String(row.body) : undefined;
  }

  /** `replyTo`: the chat that gets the site's answer, if it has one. */
  report(report: Report, replyTo: string | null = null): void {
    this.db
      .prepare("insert into reports (report, reply_to, created_at) values (?, ?, ?)")
      .run(JSON.stringify(report), replyTo, this.now());
  }

  /** Delivers waiting reports in order, and keeps those the site didn't take. */
  async deliverReports(
    post: (report: Report) => Promise<{ reply?: string | null }>,
    reply: (chat: string, text: string) => Promise<void>
  ): Promise<void> {
    this.db.prepare("delete from reports where created_at < ?").run(this.now() - REPORT_MAX_AGE_MS);
    for (const row of this.db.prepare("select * from reports order by n limit 50").all()) {
      const answer = await post(JSON.parse(String(row.report)) as Report);
      this.db.prepare("delete from reports where n = ?").run(row.n as number);
      if (row.reply_to && answer.reply) await reply(String(row.reply_to), answer.reply).catch(() => {});
    }
  }
}

/** Exactly "stop" or "arrêt", so a sentence with the word in it doesn't count. */
export function isStop(text: string | null | undefined): boolean {
  const word = (text ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[\s.!"'«»]/g, "")
    .toUpperCase();
  return word === "STOP" || word === "ARRET" || word === "ARRETER";
}
