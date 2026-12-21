"use client";

import { useState } from "react";
import TurnstileWidget from "@/components/forms/TurnstileWidget";
import SubmitButton from "./SubmitButton";

/**
 * Turnstile check plus submit button for a plain server-action form. The
 * widget adds its own hidden `cf-turnstile-response` input to the form, so
 * the action reads the token from there. The button waits for the check, or
 * someone on a slow connection would submit before it finished and be refused.
 *
 * A token works once: give this a new `key` after every submit so that the
 * next try gets a fresh one.
 */
export default function CaptchaSubmit({
  label,
  pendingLabel,
  failedMessage,
}: {
  label: string;
  pendingLabel: string;
  failedMessage: string;
}) {
  const [verified, setVerified] = useState(false);
  // With no site key (local dev) the widget renders nothing and never verifies.
  const enabled = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  return (
    <>
      <TurnstileWidget
        onVerify={() => setVerified(true)}
        onExpire={() => setVerified(false)}
        failedMessage={failedMessage}
      />
      <SubmitButton pendingLabel={pendingLabel} disabled={enabled && !verified} className="w-full">
        {label}
      </SubmitButton>
    </>
  );
}
