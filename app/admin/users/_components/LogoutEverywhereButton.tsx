"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { LogOut } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import ConfirmDialog from "@/app/admin/_components/ConfirmDialog";
import { logoutEverywhereAction } from "@/lib/actions/users";

export default function LogoutEverywhereButton({
  id,
  email,
  isSelf,
}: {
  id: string;
  email: string;
  isSelf: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  function handleConfirm() {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", id);
      try {
        await logoutEverywhereAction(formData);
        push("Logged out everywhere.", { variant: "success" });
      } catch (err) {
        unstable_rethrow(err);
        push("Something went wrong. Please try again.", { variant: "error" });
      }
      setOpen(false);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Log out ${email} everywhere`}
        title="Log out everywhere"
        className="text-brand-gray hover:text-brand-blue dark:text-white/60"
      >
        <LogOut size={16} />
      </button>
      {open && (
        <ConfirmDialog
          title="Log out everywhere?"
          body={
            isSelf
              ? "You will be logged out on every device, including this one."
              : `${email} will be logged out on every device. They can log back in with their password.`
          }
          confirmLabel="Log out"
          pendingLabel="Logging out..."
          pending={isPending}
          onConfirm={handleConfirm}
          onCancel={() => setOpen(false)}
        />
      )}
    </>
  );
}
