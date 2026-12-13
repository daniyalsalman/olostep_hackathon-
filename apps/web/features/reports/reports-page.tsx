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
import { StatusPill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Select } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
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

const statusTone = (status: "generating" | "ready" | "failed") =>
  status === "generating" ? "warning" : status === "ready" ? "positive" : "critical";

const statusLabel = (status: "generating" | "ready" | "failed") =>
  status === "generating" ? "Generating…" : status === "ready" ? "Ready" : "Failed";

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
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reports"
        description="Reports are frozen when generated: later monitoring never changes them."
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link href={`/workspaces/${workspaceId}/businesses/${businessId}`}>
              Back to business
            </Link>
          </Button>
        }
      />

      {canGenerate && (
        <Card>
          <CardContent>
            <form
              className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                create.mutate({ reportType: type, days });
              }}
            >
              <FormField id="report-type" label="Report type" className="sm:w-64">
                <Select
                  id="report-type"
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
                </Select>
              </FormField>
              <FormField id="report-period" label="Period" className="sm:w-40">
                <Select
                  id="report-period"
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                >
                  {PERIODS.map((d) => (
                    <option key={d} value={d}>
                      Last {d} days
                    </option>
                  ))}
                </Select>
              </FormField>
              <Button
                type="submit"
                disabled={create.isPending}
                className="sm:h-10 sm:w-auto"
              >
                <FileText aria-hidden /> {create.isPending ? "Requesting…" : "Generate report"}
              </Button>
              {create.error && <Alert className="w-full">{create.error.message}</Alert>}
            </form>
          </CardContent>
        </Card>
      )}

      {canGenerate && (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-1">
              <CardTitle>Scheduled reports</CardTitle>
              <CardDescription>
                The worker generates a report each period and notifies workspace members. A
                schedule starts one period from now; the report can also be downloaded as a PDF.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form
              className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                saveSchedule.mutate({ reportType: scheduleType, frequency });
              }}
            >
              <FormField id="schedule-type" label="Report type" className="sm:w-64">
                <Select
                  id="schedule-type"
                  value={scheduleType}
                  onChange={(e) => setScheduleType(e.target.value as ReportType)}
                >
                  {REPORT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {REPORT_TYPE_LABELS[t]}
                    </option>
                  ))}
                </Select>
              </FormField>
              <FormField id="schedule-frequency" label="Frequency" className="sm:w-40">
                <Select
                  id="schedule-frequency"
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as ReportScheduleFrequency)}
                >
                  {REPORT_SCHEDULE_FREQUENCIES.map((f) => (
                    <option key={f} value={f}>
                      {REPORT_SCHEDULE_FREQUENCY_LABELS[f]}
                    </option>
                  ))}
                </Select>
              </FormField>
              <Button
                type="submit"
                variant="secondary"
                disabled={saveSchedule.isPending}
                className="sm:h-10 sm:w-auto"
              >
                {saveSchedule.isPending ? "Saving…" : "Schedule report"}
              </Button>
              {saveSchedule.error && (
                <Alert className="w-full">{saveSchedule.error.message}</Alert>
              )}
            </form>

            {schedules.isPending ? (
              <Skeleton className="h-16" />
            ) : schedules.error ? (
              <ErrorState
                message={schedules.error.message}
                onRetry={() => void schedules.refetch()}
              />
            ) : schedules.data.length === 0 ? (
              <p className="text-ui text-ink-muted">No scheduled reports yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line rounded-md border border-line">
                {schedules.data.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-ui font-medium text-ink">
                        {REPORT_TYPE_LABELS[s.reportType]} ·{" "}
                        {REPORT_SCHEDULE_FREQUENCY_LABELS[s.frequency]}
                      </p>
                      <p className="text-caption text-ink-muted">
                        {s.enabled
                          ? s.nextRunAt
                            ? `Next: ${new Date(s.nextRunAt).toLocaleString()}`
                            : "Next: pending"
                          : "Paused"}
                        {s.lastRunAt && ` · last: ${new Date(s.lastRunAt).toLocaleDateString()}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={updateSchedule.isPending}
                        onClick={() =>
                          updateSchedule.mutate({ scheduleId: s.id, enabled: !s.enabled })
                        }
                      >
                        {s.enabled ? "Pause" : "Resume"}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={deleteSchedule.isPending}
                        onClick={() => deleteSchedule.mutate(s.id)}
                        className="text-critical-ink hover:bg-critical-wash hover:text-critical-ink"
                      >
                        Remove
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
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
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {reports.data.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-start justify-between gap-3 px-5 py-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-ui font-medium text-ink">
                    {r.status === "ready" ? (
                      <Link
                        className="underline decoration-line-strong underline-offset-4 transition-colors hover:text-brand hover:decoration-brand"
                        href={`/workspaces/${workspaceId}/reports/${r.id}`}
                      >
                        {r.title}
                      </Link>
                    ) : (
                      REPORT_TYPE_LABELS[r.reportType]
                    )}
                  </p>
                  <p className="mt-0.5 text-caption text-ink-muted">
                    {fmtDate(r.periodStart)} – {fmtDate(r.periodEnd)}
                    {r.generatedAt && ` · generated ${new Date(r.generatedAt).toLocaleString()}`}
                  </p>
                  {r.error && (
                    <p className="mt-1 text-caption text-critical-ink">{r.error.message}</p>
                  )}
                </div>
                <StatusPill tone={statusTone(r.status)} pulse={r.status === "generating"}>
                  {statusLabel(r.status)}
                </StatusPill>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
