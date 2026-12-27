"use client";

import { useState, useTransition } from "react";
import ConfirmDialog from "@/app/admin/_components/ConfirmDialog";
import { unlinkWhatsappAction } from "@/lib/actions/whatsapp";

export default function UnlinkButton() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="mt-4 text-sm font-semibold text-brand-red">
        Unlink this number
      </button>
      {open && (
        <ConfirmDialog
          title="Unlink this number?"
          body="No WhatsApp messages go out until a phone is linked again. Emails carry on."
          confirmLabel="Unlink"
          pendingLabel="Unlinking..."
          pending={pending}
          onCancel={() => setOpen(false)}
          onConfirm={() =>
            startTransition(async () => {
              await unlinkWhatsappAction();
              setOpen(false);
            })
          }
        />
      )}
    </>
  );
}
