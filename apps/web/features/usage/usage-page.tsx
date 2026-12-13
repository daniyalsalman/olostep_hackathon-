"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { can } from "@avp/auth";
import { ErrorState, Skeleton } from "@/components/feedback/states";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  SectionHeading,
} from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { Stat } from "@/components/ui/stat";
import { Table, TableShell, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { apiFetch } from "@/lib/api/client";
import { useWorkspace } from "../workspaces/hooks";

interface Limits {
  monthlyBudgetUsd: number | null;
  maxRequestsPerRun: number | null;
  alertThreshold: number;
}
interface UsageDto {
  periodStart: string;
  totals: { requests: number; costUsd: number; reportedCostUsd: number; reportedRequests: number };
  byProvider: {
    provider: string;
    operation: string;
    requests: number;
    inputTokens: number;
    outputTokens: number;
    costUsd: number;
  }[];
  daily: { day: string; requests: number; costUsd: number }[];
  limits: Limits;
  pricingVersion: string;
}
interface ForecastDto {
  monthToDateUsd: number;
  projectedScheduledMonthlyUsd: number;
  monthlyBudgetUsd: number | null;
  businesses: {
    businessId: string;
    frequency: string;
    requestsPerRun: number;
    estimatedCostPerRunUsd: number;
    runsPerMonth: number;
    estimatedMonthlyCostUsd: number;
    exceedsRequestLimit: boolean;
  }[];
  note: string;
}

const usd = (n: number) => `$${n < 1 ? n.toFixed(4) : n.toFixed(2)}`;
const base = (ws: string) => `/api/v1/workspaces/${encodeURIComponent(ws)}` as const;

export function UsagePage({ workspaceId }: { workspaceId: string }) {
  const workspace = useWorkspace(workspaceId);
  const canManage = workspace.data ? can(workspace.data.role, "settings:manage") : false;
  const usage = useQuery({
    queryKey: ["workspaces", workspaceId, "usage"],
    queryFn: () => apiFetch<UsageDto>(`${base(workspaceId)}/usage`),
  });
  const forecast = useQuery({
    queryKey: ["workspaces", workspaceId, "usage", "forecast"],
    queryFn: () => apiFetch<ForecastDto>(`${base(workspaceId)}/usage/forecast`),
  });

  if (usage.isPending) return <Skeleton className="h-64" />;
  if (usage.error)
    return <ErrorState message={usage.error.message} onRetry={() => void usage.refetch()} />;
  const u = usage.data;
  const budget = u.limits.monthlyBudgetUsd;
  const ratio = budget ? Math.min(1, u.totals.costUsd / budget) : null;
  const budgetPercent = ratio === null ? null : Math.round(ratio * 100);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Usage and costs"
        description={`Since ${new Date(u.periodStart).toLocaleDateString()} (UTC month). Costs are estimates from ${u.pricingVersion} unless the provider reported the charge (${u.totals.reportedRequests} of ${u.totals.requests} requests).`}
        back={{ href: `/workspaces/${workspaceId}/businesses`, label: "Back to workspace" }}
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <Stat label="Estimated spend this month" value={usd(u.totals.costUsd)} />
        <Stat label="Billable requests" value={String(u.totals.requests)} />
        <Stat label="Monthly budget" value={budget === null ? "No limit" : usd(budget)} />
      </section>

      {ratio !== null && budgetPercent !== null && budget !== null && (
        <Card>
          <CardContent className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <p className="text-caption font-semibold tracking-[0.02em] text-ink-muted">
                Monthly budget
              </p>
              <p className="tabular text-caption font-semibold text-ink-variant">
                {usd(u.totals.costUsd)} of {usd(budget)}
              </p>
            </div>
            <Progress
              aria-label="Budget used"
              value={budgetPercent}
              tone={
                ratio >= 1 ? "critical" : ratio >= u.limits.alertThreshold ? "warning" : "positive"
              }
            />
            <p className="text-caption text-ink-muted">{budgetPercent}% of budget used</p>
          </CardContent>
        </Card>
      )}

      <section className="flex flex-col gap-3">
        <SectionHeading title="By provider and operation" />
        {u.byProvider.length === 0 ? (
          <p className="text-ui text-ink-muted">No billable usage recorded this month.</p>
        ) : (
          <TableShell>
            <Table>
              <THead>
                <TR>
                  <TH>Provider</TH>
                  <TH>Operation</TH>
                  <TH className="text-right">Requests</TH>
                  <TH className="text-right">Tokens in / out</TH>
                  <TH className="text-right">Est. cost</TH>
                </TR>
              </THead>
              <TBody>
                {u.byProvider.map((r) => (
                  <TR key={`${r.provider}-${r.operation}`}>
                    <TD className="font-medium text-ink capitalize">{r.provider}</TD>
                    <TD className="capitalize">{r.operation.replaceAll("_", " ")}</TD>
                    <TD className="tabular text-right">{r.requests}</TD>
                    <TD className="tabular text-right">
                      {r.inputTokens || r.outputTokens
                        ? `${r.inputTokens.toLocaleString()} / ${r.outputTokens.toLocaleString()}`
                        : "-"}
                    </TD>
                    <TD className="tabular text-right font-medium text-ink">{usd(r.costUsd)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </TableShell>
        )}
      </section>

      {forecast.data && (
        <Card>
          <CardHeader>
            <CardTitle>Scheduled monitoring forecast</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="max-w-3xl text-ui leading-relaxed text-ink-muted">
              Projected{" "}
              <span className="tabular font-semibold text-ink">
                {usd(forecast.data.projectedScheduledMonthlyUsd)}
              </span>{" "}
              per month for enabled schedules. {forecast.data.note}
            </p>
            {forecast.data.businesses.length === 0 ? (
              <p className="text-caption text-ink-muted">No enabled monitoring schedules.</p>
            ) : (
              <TableShell>
                <Table>
                  <THead>
                    <TR>
                      <TH>Frequency</TH>
                      <TH className="text-right">Requests per run</TH>
                      <TH className="text-right">Est. cost per run</TH>
                      <TH className="text-right">Runs per month</TH>
                      <TH className="text-right">Est. monthly</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {forecast.data.businesses.map((b) => (
                      <TR key={b.businessId}>
                        <TD>
                          <span className="font-medium text-ink capitalize">{b.frequency}</span>
                          {b.exceedsRequestLimit && (
                            <Badge tone="critical" className="ml-2">
                              Over request limit
                            </Badge>
                          )}
                        </TD>
                        <TD className="tabular text-right">{b.requestsPerRun}</TD>
                        <TD className="tabular text-right">{usd(b.estimatedCostPerRunUsd)}</TD>
                        <TD className="tabular text-right">{b.runsPerMonth}</TD>
                        <TD className="tabular text-right font-medium text-ink">
                          {usd(b.estimatedMonthlyCostUsd)}
                        </TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </TableShell>
            )}
            {forecast.data.businesses.some((b) => b.exceedsRequestLimit) && (
              <Alert>
                Some schedules need more requests per run than the workspace limit; those runs will
                be rejected.
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      <LimitsForm workspaceId={workspaceId} initial={u.limits} canManage={canManage} />
    </div>
  );
}

function LimitsForm({
  workspaceId,
  initial,
  canManage,
}: {
  workspaceId: string;
  initial: Limits;
  canManage: boolean;
}) {
  const qc = useQueryClient();
  const [budget, setBudget] = useState(initial.monthlyBudgetUsd?.toString() ?? "");
  const [maxReq, setMaxReq] = useState(initial.maxRequestsPerRun?.toString() ?? "");
  const [threshold, setThreshold] = useState(Math.round(initial.alertThreshold * 100));
  const save = useMutation({
    mutationFn: (body: Limits) =>
      apiFetch<Limits>(`${base(workspaceId)}/limits`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["workspaces", workspaceId, "usage"] }),
  });
  return (
    <Card>
      <CardHeader>
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle>Budget controls</CardTitle>
          <p className="max-w-2xl text-caption leading-relaxed text-ink-muted">
            Monitoring runs are checked before any provider request: a run is rejected if it needs
            more requests than the per-run limit or its estimated cost would exceed the remaining
            monthly budget.
          </p>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate({
              monthlyBudgetUsd: budget.trim() === "" ? null : Number(budget),
              maxRequestsPerRun: maxReq.trim() === "" ? null : Number(maxReq),
              alertThreshold: threshold / 100,
            });
          }}
        >
          <fieldset disabled={!canManage} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <FormField id="limits-budget" label="Monthly budget (USD, empty = none)">
              <Input
                id="limits-budget"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                className="tabular max-w-48"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
            </FormField>
            <FormField id="limits-max-requests" label="Max requests per run (empty = none)">
              <Input
                id="limits-max-requests"
                type="number"
                min={1}
                inputMode="numeric"
                className="tabular max-w-48"
                value={maxReq}
                onChange={(e) => setMaxReq(e.target.value)}
              />
            </FormField>
            <FormField id="limits-alert-threshold" label="Alert at (% of budget)">
              <Input
                id="limits-alert-threshold"
                type="number"
                min={10}
                max={100}
                inputMode="numeric"
                className="tabular max-w-48"
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
              />
            </FormField>
          </fieldset>
          {canManage && (
            <div>
              <Button type="submit" size="sm" disabled={save.isPending}>
                {save.isPending ? "Saving…" : "Save limits"}
              </Button>
            </div>
          )}
        </form>
        {save.error && <Alert>{save.error.message}</Alert>}
        {save.isSuccess && <Alert tone="success">Saved.</Alert>}
      </CardContent>
    </Card>
  );
}
