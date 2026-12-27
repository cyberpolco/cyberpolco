"use client";

import { useState, useTransition } from "react";
import ConfirmDialog from "@/app/admin/_components/ConfirmDialog";
import { useToast } from "@/components/ui/toast";
import { inviteToWhatsappAction } from "@/lib/actions/whatsapp";

export default function InviteButton({ count }: { count: number }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { push } = useToast();

  function send() {
    startTransition(async () => {
      const result = await inviteToWhatsappAction();
      setOpen(false);
      if ("error" in result) push(result.error, { variant: "error" });
      else if (result.failed > 0) push(`${result.sent} sent, ${result.failed} failed. Click again to retry those.`, { variant: "error" });
      else push(`${result.sent} invitation${result.sent === 1 ? "" : "s"} sent.`);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-4 rounded-full bg-brand-red px-5 py-2.5 text-sm font-semibold text-white"
      >
        Email the invitation
      </button>
      {open && (
        <ConfirmDialog
          title="Email the WhatsApp invitation?"
          body={`${count} client${count === 1 ? "" : "s"} or student${count === 1 ? "" : "s"} not asked yet, up to 60 at a time. Each person only ever gets it once.`}
          confirmLabel="Send"
          pendingLabel="Sending..."
          pending={pending}
          onCancel={() => setOpen(false)}
          onConfirm={send}
        />
      )}
    </>
  );
}
