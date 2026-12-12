"use client";

import Link from "next/link";
import { useState } from "react";
import { FileText } from "lucide-react";
import { can } from "@avp/auth";
import {
  REPORT_DEFAULT_DAYS,
  REPORT_SCHEDULE_FREQUENCIES,
  REPORT_SCHEDULE_FREQUENCY_LABELS,
  REPORT_TYPE_LABELS,
  REPORT_TYPES,
  type ReportType,
  type ReportScheduleFrequency,
} from "@avp/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { useWorkspace } from "../workspaces/hooks";
import {
  useCreateReport,
  useDeleteReportSchedule,
  useReportSchedules,
  useReports,
  useSaveReportSchedule,
  useUpdateReportSchedule,
} from "./hooks";

const PERIODS = [7, 30, 90] as const;
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString();

const STATUS_STYLE = {
  generating: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100",
  ready: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100",
  failed: "bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-100",
} as const;

export function ReportsPage({
  workspaceId,
  businessId,
}: {
  workspaceId: string;
  businessId: string;
}) {
  const workspace = useWorkspace(workspaceId);
  const canGenerate = workspace.data ? can(workspace.data.role, "reports:generate") : false;
  const reports = useReports(workspaceId, businessId);
  const create = useCreateReport(workspaceId, businessId);
  const schedules = useReportSchedules(workspaceId, businessId);
  const saveSchedule = useSaveReportSchedule(workspaceId, businessId);
  const updateSchedule = useUpdateReportSchedule(workspaceId, businessId);
  const deleteSchedule = useDeleteReportSchedule(workspaceId, businessId);
  const [type, setType] = useState<ReportType>("visibility_audit");
  const [days, setDays] = useState<number>(REPORT_DEFAULT_DAYS.visibility_audit);
  const [scheduleType, setScheduleType] = useState<ReportType>("weekly_summary");
  const [frequency, setFrequency] = useState<ReportScheduleFrequency>("weekly");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Reports</h1>
          <p className="text-muted-foreground text-sm">
            Reports are frozen when generated: later monitoring never changes them.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={`/workspaces/${workspaceId}/businesses/${businessId}`}>Back to business</Link>
        </Button>
      </div>

      {canGenerate && (
        <form
          className="flex flex-wrap items-end gap-3 rounded-lg border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate({ reportType: type, days });
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            Report type
            <select
              className="bg-background h-9 rounded-md border px-2"
              value={type}
              onChange={(e) => {
                const t = e.target.value as ReportType;
                setType(t);
                setDays(REPORT_DEFAULT_DAYS[t]);
              }}
            >
              {REPORT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {REPORT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Period
            <select
              className="bg-background h-9 rounded-md border px-2"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              {PERIODS.map((d) => (
                <option key={d} value={d}>
                  Last {d} days
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" disabled={create.isPending}>
            <FileText aria-hidden /> {create.isPending ? "Requesting…" : "Generate report"}
          </Button>
          {create.error && <Alert>{create.error.message}</Alert>}
        </form>
      )}

      {canGenerate && (
        <section className="space-y-4 rounded-lg border p-4">
          <div>
            <h2 className="font-medium">Scheduled reports</h2>
            <p className="text-muted-foreground text-sm">
              The worker generates a report each period and notifies workspace members. A schedule
              starts one period from now; the report can also be downloaded as a PDF.
            </p>
          </div>
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              saveSchedule.mutate({ reportType: scheduleType, frequency });
            }}
          >
            <label className="flex flex-col gap-1 text-sm">
              Report type
              <select
                className="bg-background h-9 rounded-md border px-2"
                value={scheduleType}
                onChange={(e) => setScheduleType(e.target.value as ReportType)}
              >
                {REPORT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {REPORT_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Frequency
              <select
                className="bg-background h-9 rounded-md border px-2"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as ReportScheduleFrequency)}
              >
                {REPORT_SCHEDULE_FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {REPORT_SCHEDULE_FREQUENCY_LABELS[f]}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" variant="outline" disabled={saveSchedule.isPending}>
              {saveSchedule.isPending ? "Saving…" : "Schedule report"}
            </Button>
            {saveSchedule.error && <Alert>{saveSchedule.error.message}</Alert>}
          </form>
          {schedules.isPending ? (
            <Skeleton className="h-16" />
          ) : schedules.error ? (
            <ErrorState
              message={schedules.error.message}
              onRetry={() => void schedules.refetch()}
            />
          ) : schedules.data.length === 0 ? (
            <p className="text-muted-foreground text-sm">No scheduled reports yet.</p>
          ) : (
            <ul className="divide-y rounded-md border">
              {schedules.data.map((s) => (
                <li
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                >
                  <div>
                    <p className="font-medium">
                      {REPORT_TYPE_LABELS[s.reportType]} ·{" "}
                      {REPORT_SCHEDULE_FREQUENCY_LABELS[s.frequency]}
                    </p>
                    <p className="text-muted-foreground">
                      {s.enabled
                        ? s.nextRunAt
                          ? `Next: ${new Date(s.nextRunAt).toLocaleString()}`
                          : "Next: pending"
                        : "Paused"}
                      {s.lastRunAt && ` · last: ${new Date(s.lastRunAt).toLocaleDateString()}`}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={updateSchedule.isPending}
                      onClick={() =>
                        updateSchedule.mutate({ scheduleId: s.id, enabled: !s.enabled })
                      }
                    >
                      {s.enabled ? "Pause" : "Resume"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={deleteSchedule.isPending}
                      onClick={() => deleteSchedule.mutate(s.id)}
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {reports.isPending ? (
        <Skeleton className="h-32" />
      ) : reports.error ? (
        <ErrorState message={reports.error.message} onRetry={() => void reports.refetch()} />
      ) : reports.data.length === 0 ? (
        <EmptyState title="No reports yet">
          Generate a report to capture visibility metrics for a period.
        </EmptyState>
      ) : (
        <ul className="divide-y rounded-lg border">
          {reports.data.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
              <div>
                <p className="font-medium">
                  {r.status === "ready" ? (
                    <Link
                      className="underline-offset-4 hover:underline"
                      href={`/workspaces/${workspaceId}/reports/${r.id}`}
                    >
                      {r.title}
                    </Link>
                  ) : (
                    REPORT_TYPE_LABELS[r.reportType]
                  )}
                </p>
                <p className="text-muted-foreground text-sm">
                  {fmtDate(r.periodStart)} – {fmtDate(r.periodEnd)}
                  {r.generatedAt && ` · generated ${new Date(r.generatedAt).toLocaleString()}`}
                </p>
                {r.error && (
                  <p className="text-sm text-red-700 dark:text-red-300">{r.error.message}</p>
                )}
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[r.status]}`}
              >
                {r.status === "generating"
                  ? "Generating…"
                  : r.status === "ready"
                    ? "Ready"
                    : "Failed"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
