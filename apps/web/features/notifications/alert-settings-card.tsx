"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-1.5">
          <CardTitle>Change alerts</CardTitle>
          <p className="max-w-3xl text-ui leading-relaxed text-ink-muted">
            After each run, results are compared with the previous run of the same configuration.
            Alerts are sent only when both runs have enough valid responses and the change is large
            enough.
          </p>
        </div>
      </CardHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(form);
        }}
      >
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-canvas/60 px-4 py-3">
            <Label htmlFor="change-alerts-enabled">Change alerts enabled</Label>
            <Switch
              id="change-alerts-enabled"
              disabled={!canManage}
              checked={form.enabled}
              onCheckedChange={(checked) => setForm({ ...form, enabled: checked })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="min-sample" label="Minimum valid responses per run">
              <Input
                id="min-sample"
                type="number"
                min={5}
                max={1000}
                disabled={!canManage}
                value={form.minSample}
                onChange={(e) => setForm({ ...form, minSample: Number(e.target.value) })}
              />
            </FormField>
            <FormField id="change-points" label="Minimum change (percentage points)">
              <Input
                id="change-points"
                type="number"
                min={1}
                max={100}
                disabled={!canManage}
                value={Math.round(form.changePoints * 100)}
                onChange={(e) => setForm({ ...form, changePoints: Number(e.target.value) / 100 })}
              />
            </FormField>
          </div>
          {save.error && <Alert>{save.error.message}</Alert>}
          {save.isSuccess && <Alert tone="success">Saved.</Alert>}
        </CardContent>
        {canManage && (
          <CardFooter className="justify-end">
            <Button type="submit" size="sm" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </CardFooter>
        )}
      </form>
    </Card>
  );
}
