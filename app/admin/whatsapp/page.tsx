import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/rbac";
import { countPhoneConsents } from "@/lib/db/phone-consents";
import { getRecentPhoneMessages, type PhoneMessage } from "@/lib/db/phone-messages";
import { getSettings, type WhatsappMode } from "@/lib/db/settings";
import { TEMPLATE_REGISTRY, type TemplateKey } from "@/lib/email/template-registry";
import { getGatewayStatus, type GatewayStatus } from "@/lib/messaging/gateway-status";
import { getPhoneDirectory, PHONE_GROUPS } from "@/lib/messaging/directory";
import { getWhatsappInvitees } from "@/lib/messaging/invite";
import { smsConfigured, whatsappConfigured } from "@/lib/messaging/text-message";
import { setWhatsappModeAction } from "@/lib/actions/whatsapp";
import { formatDateTime } from "@/lib/utils/date-format";
import SubmitButton from "@/app/admin/_components/SubmitButton";
import InviteButton from "./_components/InviteButton";
import PhoneDirectory from "./_components/PhoneDirectory";
import RefreshWhileLinking from "./_components/RefreshWhileLinking";
import UnlinkButton from "./_components/UnlinkButton";

export const metadata: Metadata = { title: "WhatsApp" };

// Sending the invitations is paced, see lib/messaging/invite.ts.
export const maxDuration = 120;

const MODES: { value: WhatsappMode; label: string; hint: string }[] = [
  { value: "off", label: "Nobody (paused)", hint: "Nothing is sent and nobody is asked. Emails carry on." },
  { value: "staff", label: "Staff only", hint: "For testing: staff who turned it on under My Profile (super admins: on their own page under Users)." },
  { value: "all", label: "Everyone who agreed", hint: "Clients and students are asked in their account and on the forms." },
];

const REASONS: Record<string, string> = {
  not_on_whatsapp: "Number isn't on WhatsApp",
  disconnected: "WhatsApp was disconnected",
  gateway_unreachable: "WhatsApp service didn't answer",
  no_report: "WhatsApp service never confirmed it",
  expired: "Waited too long to be sent",
  daily_limit: "Daily limit reached",
  send_failed: "WhatsApp refused it",
};

const card = "rounded-2xl border border-black/5 bg-white p-5 dark:border-white/10 dark:bg-brand-dark-2";
const heading = "text-lg font-semibold text-brand-dark dark:text-white";
const muted = "text-sm text-brand-gray dark:text-white/60";

export default async function WhatsappPage({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  await requireRole(["super_admin"]);
  const { group } = await searchParams;
  const [status, { whatsappMode }, consents, messages, invitees, directory] = await Promise.all([
    getGatewayStatus(),
    getSettings(),
    countPhoneConsents(),
    getRecentPhoneMessages(),
    getWhatsappInvitees(),
    getPhoneDirectory(),
  ]);

  const tiles = [
    { label: "Turned on", value: consents.on },
    { label: "Turned off", value: consents.off },
    { label: "Invited, no answer yet", value: consents.invited },
    { label: "Not asked yet", value: invitees.length },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold text-brand-dark dark:text-white">WhatsApp</h1>
      <p className={`mt-1 ${muted}`}>
        Short messages sent as well as the emails, to people who agreed. Change the wording under{" "}
        <Link href="/admin/templates" className="font-semibold text-brand-blue">
          Templates
        </Link>
        .
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className={heading}>Connection</h2>
          <Connection status={status} />
          <p className={`mt-4 ${muted}`}>
            SMS backup for urgent payment reminders: {smsConfigured() ? "on" : "not set up"}.
          </p>
        </section>

        <section className={card}>
          <h2 className={heading}>Who gets messages</h2>
          <form action={setWhatsappModeAction} className="mt-3 space-y-3">
            {MODES.map((mode) => (
              <label key={mode.value} className="flex cursor-pointer items-start gap-3">
                <input
                  type="radio"
                  name="mode"
                  value={mode.value}
                  defaultChecked={mode.value === whatsappMode}
                  className="mt-1 accent-brand-red"
                />
                <span>
                  <span className="block text-sm font-medium text-brand-dark dark:text-white">{mode.label}</span>
                  <span className="block text-xs text-brand-gray dark:text-white/60">{mode.hint}</span>
                </span>
              </label>
            ))}
            <SubmitButton variant="subtle">Save</SubmitButton>
          </form>
        </section>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className={card}>
            <p className={muted}>{tile.label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-brand-dark dark:text-white">{tile.value}</p>
          </div>
        ))}
      </div>
      {whatsappConfigured() && whatsappMode === "all" && invitees.length > 0 && <InviteButton count={invitees.length} />}

      <PhoneDirectory directory={directory} selected={PHONE_GROUPS.find((g) => g === group) ?? "staff"} />

      <h2 className={`mt-8 ${heading}`}>Recent messages</h2>
      {messages.length === 0 ? (
        <p className={`mt-3 ${muted}`}>Nothing sent yet.</p>
      ) : (
        <div className={`mt-3 overflow-x-auto ${card} p-0`}>
          <table className="w-full text-left text-sm">
            <thead className="bg-brand-dark-2/5 text-xs uppercase tracking-wide text-brand-gray dark:bg-white/5 dark:text-white/60">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3">Phone</th>
                <th className="px-5 py-3">Message</th>
                <th className="px-5 py-3">Result</th>
              </tr>
            </thead>
            <tbody>
              {messages.map((m) => (
                <tr key={m.id} className="border-t border-black/5 text-brand-gray dark:border-white/10 dark:text-white/60">
                  <td className="whitespace-nowrap px-5 py-3">{formatDateTime(m.createdAt)}</td>
                  <td className="whitespace-nowrap px-5 py-3">{m.phone}</td>
                  <td className="px-5 py-3">{TEMPLATE_REGISTRY[m.template as TemplateKey]?.label ?? m.template}</td>
                  <td className="px-5 py-3">{describeResult(m)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function describeResult(m: PhoneMessage): string {
  const why = m.reason ? (REASONS[m.reason] ?? "WhatsApp service error") : "";
  if (m.status === "queued") return "Waiting";
  if (m.status === "sent") {
    if (m.channel !== "sms") return "Sent";
    if (m.smsStatus === "failed") return `SMS not delivered (${why})`;
    return `${m.smsStatus === "delivered" ? "Delivered" : "Sent"} by SMS (${why})`;
  }
  return `Not sent: ${why}`;
}

function Connection({ status }: { status: GatewayStatus }) {
  if (status.state === "not_configured") return <p className={`mt-3 ${muted}`}>The WhatsApp service isn&apos;t set up yet.</p>;
  if (status.state === "unreachable") {
    return <p className="mt-3 text-sm text-brand-red">The WhatsApp service isn&apos;t answering. Reload in a minute.</p>;
  }
  if (status.state === "connected") {
    return (
      <>
        <p className="mt-3 text-sm font-medium text-status-good">Connected{status.phone && ` as ${status.phone}`}</p>
        <p className={`mt-1 ${muted}`}>
          {status.sentToday} sent today, {status.queued} waiting.
        </p>
        <UnlinkButton />
      </>
    );
  }
  return (
    <>
      <RefreshWhileLinking />
      {status.qr ? (
        <>
          <p className={`mt-3 ${muted}`}>
            On the company phone: WhatsApp → Settings → Linked devices → Link a device, then scan this code. It changes
            every few seconds.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element -- a data: URL, nothing to optimise */}
          <img src={status.qr} alt="QR code to link the WhatsApp number" width={264} height={264} className="mt-3 rounded-lg bg-white p-2" />
        </>
      ) : (
        <>
          <p className={`mt-3 ${muted}`}>
            Connecting… If this lasts more than a minute, check WhatsApp on the company phone, then unlink to start over.
          </p>
          <UnlinkButton />
        </>
      )}
    </>
  );
}
