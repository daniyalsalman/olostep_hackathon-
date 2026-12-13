"use client";

import { NOTIFICATION_TYPE_LABELS } from "@avp/shared";
import Link from "next/link";
import { useState } from "react";
import { ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardFooter } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableShell, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { usePreferences, useSavePreferences, type PreferenceDto } from "./hooks";

const CHANNELS = ["inApp", "email"] as const;

export function NotificationPreferences({ workspaceId }: { workspaceId: string }) {
  const prefs = usePreferences(workspaceId);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Notification preferences"
        description="Applies to you in this workspace. Alert thresholds are set per business on its monitoring page."
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link href={`/workspaces/${workspaceId}/businesses`}>Back to workspace</Link>
          </Button>
        }
      />
      {prefs.isPending ? (
        <Skeleton className="h-64" />
      ) : prefs.error ? (
        <ErrorState message={prefs.error.message} onRetry={() => void prefs.refetch()} />
      ) : (
        // Remount when the query data changes (refetch or save) so local toggles resync.
        <PreferencesForm
          key={JSON.stringify(prefs.data)}
          workspaceId={workspaceId}
          initial={prefs.data}
        />
      )}
    </div>
  );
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
    <Card className="overflow-hidden">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(rows);
        }}
      >
        <TableShell className="rounded-none border-0">
          <Table>
            <THead>
              <TR>
                <TH>Alert</TH>
                <TH className="text-center">In app</TH>
                <TH className="text-center">Email</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((p, i) => (
                <TR key={p.type}>
                  <TD className="text-ink">{NOTIFICATION_TYPE_LABELS[p.type]}</TD>
                  {CHANNELS.map((k) => (
                    <TD key={k}>
                      <div className="flex justify-center">
                        <Checkbox
                          aria-label={`${NOTIFICATION_TYPE_LABELS[p.type]}: ${k === "inApp" ? "in app" : "email"}`}
                          checked={p[k]}
                          onCheckedChange={() => toggle(i, k)}
                        />
                      </div>
                    </TD>
                  ))}
                </TR>
              ))}
            </TBody>
          </Table>
        </TableShell>
        <CardFooter className="justify-end gap-3">
          {save.error && <Alert className="mr-auto">{save.error.message}</Alert>}
          {save.isSuccess && (
            <Alert tone="success" className="mr-auto">
              Saved.
            </Alert>
          )}
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save preferences"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
