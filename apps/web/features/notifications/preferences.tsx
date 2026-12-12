"use client";

import Link from "next/link";
import { useState } from "react";
import { NOTIFICATION_TYPE_LABELS } from "@avp/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/feedback/states";
import { usePreferences, useSavePreferences, type PreferenceDto } from "./hooks";

export function NotificationPreferences({ workspaceId }: { workspaceId: string }) {
  const prefs = usePreferences(workspaceId);
  if (prefs.isPending) return <Skeleton className="h-64" />;
  if (prefs.error)
    return <ErrorState message={prefs.error.message} onRetry={() => void prefs.refetch()} />;
  return <PreferencesForm workspaceId={workspaceId} initial={prefs.data} />;
}

function PreferencesForm({
  workspaceId,
  initial,
}: {
  workspaceId: string;
  initial: PreferenceDto[];
}) {
  const [rows, setRows] = useState(initial);
  const save = useSavePreferences(workspaceId);
  const toggle = (i: number, key: "inApp" | "email") =>
    setRows((r) => r.map((p, j) => (j === i ? { ...p, [key]: !p[key] } : p)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Notification preferences</h1>
          <p className="text-muted-foreground text-sm">
            Applies to you in this workspace. Alert thresholds are set per business on its
            monitoring page.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={`/workspaces/${workspaceId}/businesses`}>Back to workspace</Link>
        </Button>
      </div>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(rows);
        }}
      >
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>
                <th className="px-3 py-2 font-medium">Alert</th>
                <th className="px-3 py-2 text-center font-medium">In app</th>
                <th className="px-3 py-2 text-center font-medium">Email</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((p, i) => (
                <tr key={p.type}>
                  <td className="px-3 py-2">{NOTIFICATION_TYPE_LABELS[p.type]}</td>
                  {(["inApp", "email"] as const).map((k) => (
                    <td key={k} className="px-3 py-2 text-center">
                      <input
                        type="checkbox"
                        className="size-4"
                        aria-label={`${NOTIFICATION_TYPE_LABELS[p.type]}: ${k === "inApp" ? "in app" : "email"}`}
                        checked={p[k]}
                        onChange={() => toggle(i, k)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save preferences"}
          </Button>
          {save.isSuccess && <Alert tone="success">Saved.</Alert>}
          {save.error && <Alert>{save.error.message}</Alert>}
        </div>
      </form>
    </div>
  );
}
