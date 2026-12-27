"use client";

import { useActionState } from "react";
import { setWhatsappAction } from "@/lib/actions/whatsapp";
import { usePortalI18n } from "./PortalI18n";
import SubmitButton from "./SubmitButton";

export default function WhatsappSwitch({ on, answered }: { on: boolean; answered: boolean }) {
  const [error, action] = useActionState(setWhatsappAction, null);
  const { t } = usePortalI18n();
  const w = t.whatsapp;
  return (
    <form action={action} className="shrink-0">
      <div className="flex gap-2">
        {!on && (
          <SubmitButton name="choice" value="on" variant="subtle" pendingLabel={t.common.saving}>
            {answered ? w.turnOn : w.yes}
          </SubmitButton>
        )}
        {(on || !answered) && (
          <SubmitButton name="choice" value="off" variant="subtle" pendingLabel={t.common.saving}>
            {on ? w.turnOff : w.no}
          </SubmitButton>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 max-w-60 text-sm text-brand-red">
          {error}
        </p>
      )}
    </form>
  );
}
