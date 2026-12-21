"use client";

import { useState } from "react";
import { isEmailStage, isReopenTransition, isValidStageTransition, STAGES, type Application, type EmailStage, type Stage } from "@/lib/types/applications";
import { useToast } from "@/components/ui/toast";
import StageEmailDialog from "./StageEmailDialog";

const label = (s: Stage) => STAGES.find((x) => x.value === s)?.label ?? s;

/**
 * Shared by the board, the list and the detail page: a move into
 * Interview/Offer/Hired/Rejected opens the email dialog instead of moving
 * straight away, and a move the pipeline doesn't allow is refused with a
 * toast. `intercept` returns true when it has taken over (or refused) the
 * move. `canReopen` (super admin) allows Interview/Hired/Rejected → New.
 */
export function useStageEmailDialog(onMoved: (id: string, stage: Stage) => void, canReopen = false) {
  const [target, setTarget] = useState<{ application: Application; stage: EmailStage } | null>(null);
  const { push } = useToast();

  function intercept(application: Application, stage: Stage): boolean {
    if (application.stage === stage) return false;
    if (!isValidStageTransition(application.stage, stage, { canReopen })) {
      push(
        isReopenTransition(application.stage, stage)
          ? `Only a super admin can move a ${label(application.stage)} candidate back to New.`
          : `Can't move from ${label(application.stage)} to ${label(stage)} — move one stage at a time.`,
        { variant: "error" }
      );
      return true;
    }
    if (!isEmailStage(stage)) return false;
    setTarget({ application, stage });
    return true;
  }

  const dialog = target ? (
    <StageEmailDialog
      application={target.application}
      stage={target.stage}
      onClose={() => setTarget(null)}
      onMoved={({ emailed }) => {
        onMoved(target.application.id, target.stage);
        push(
          emailed
            ? `Moved to ${label(target.stage)} and emailed ${target.application.email}.`
            : `Moved to ${label(target.stage)} — no email sent.`,
          { variant: "success" }
        );
        setTarget(null);
      }}
    />
  ) : null;

  return { intercept, dialog };
}
