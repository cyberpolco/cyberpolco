"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { STAGES, type Application, type Stage } from "@/lib/types/applications";
import { moveApplicationStageAction } from "@/lib/actions/applications";
import { useToast } from "@/components/ui/toast";
import { useStageEmailDialog } from "./useStageEmailDialog";
import KanbanColumn from "./KanbanColumn";
import ApplicationFilters, { useApplicationFilters } from "./ApplicationFilters";

export default function KanbanBoard({ applications, canReopen }: { applications: Application[]; canReopen: boolean }) {
  const [items, setItems] = useState(applications);
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [, startTransition] = useTransition();
  const { push } = useToast();
  const { intercept, dialog } = useStageEmailDialog(
    (id, stage) => setItems((prev) => prev.map((a) => (a.id === id ? { ...a, stage } : a))),
    canReopen
  );
  const { filters, setFilters, jobs, filtered } = useApplicationFilters(items);

  function moveCard(id: string, stage: Stage) {
    const current = items.find((a) => a.id === id);
    if (!current || current.stage === stage) return;
    if (intercept(current, stage)) return;
    const prevStage = current.stage;
    setItems((prev) => prev.map((a) => (a.id === id ? { ...a, stage } : a)));
    setPendingIds((prev) => new Set(prev).add(id));

    startTransition(async () => {
      try {
        await moveApplicationStageAction(id, stage);
      } catch (err) {
        unstable_rethrow(err);
        if (prevStage) {
          setItems((prev) => prev.map((a) => (a.id === id ? { ...a, stage: prevStage } : a)));
        }
        push("Failed to update stage. Please try again.", { variant: "error" });
      } finally {
        setPendingIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
    });
  }

  return (
    <div>
      <ApplicationFilters
        filters={filters}
        onChange={setFilters}
        jobs={jobs}
        shown={filtered.length}
        total={items.length}
        showStage={false}
      />
      <div className="flex gap-4 overflow-x-auto pb-4">
        {dialog}
        {STAGES.map((s) => (
          <KanbanColumn
            key={s.value}
            label={s.label}
            stage={s.value}
            applications={filtered.filter((a) => a.stage === s.value)}
            pendingIds={pendingIds}
            onDrop={moveCard}
            onStageChange={moveCard}
          />
        ))}
      </div>
    </div>
  );
}
