"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAlertSettings, useSaveAlertSettings, type AlertSettingsDto } from "./hooks";

/** Per-business alert thresholds (Module 17). Admins edit; others see the current values. */
export function AlertSettingsCard(props: {
  workspaceId: string;
  businessId: string;
  canManage: boolean;
}) {
  const settings = useAlertSettings(props.workspaceId, props.businessId);
  if (!settings.data) return null;
  return (
    <AlertSettingsForm key={JSON.stringify(settings.data)} {...props} initial={settings.data} />
  );
}

function AlertSettingsForm({
  workspaceId,
  businessId,
  canManage,
  initial,
}: {
  workspaceId: string;
  businessId: string;
  canManage: boolean;
  initial: AlertSettingsDto;
}) {
  const [form, setForm] = useState(initial);
  const save = useSaveAlertSettings(workspaceId, businessId);
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <div>
        <h2 className="font-semibold">Change alerts</h2>
        <p className="text-muted-foreground text-sm">
          After each run, results are compared with the previous run of the same configuration.
          Alerts are sent only when both runs have enough valid responses and the change is large
          enough.
        </p>
      </div>
      <form
        className="flex flex-wrap items-end gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(form);
        }}
      >
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4"
            disabled={!canManage}
            checked={form.enabled}
            onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
          />
          Change alerts enabled
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Minimum valid responses per run
          <input
            type="number"
            min={5}
            max={1000}
            disabled={!canManage}
            className="bg-background h-9 w-32 rounded-md border px-2"
            value={form.minSample}
            onChange={(e) => setForm({ ...form, minSample: Number(e.target.value) })}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Minimum change (percentage points)
          <input
            type="number"
            min={1}
            max={100}
            disabled={!canManage}
            className="bg-background h-9 w-32 rounded-md border px-2"
            value={Math.round(form.changePoints * 100)}
            onChange={(e) => setForm({ ...form, changePoints: Number(e.target.value) / 100 })}
          />
        </label>
        {canManage && (
          <Button type="submit" size="sm" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        )}
      </form>
      {save.error && <Alert>{save.error.message}</Alert>}
      {save.isSuccess && <Alert tone="success">Saved.</Alert>}
    </section>
  );
}
