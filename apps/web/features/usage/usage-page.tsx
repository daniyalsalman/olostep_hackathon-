"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { can } from "@avp/auth";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ErrorState, Skeleton } from "@/components/feedback/states";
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

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Usage and costs</h1>
          <p className="text-muted-foreground text-sm">
            Since {new Date(u.periodStart).toLocaleDateString()} (UTC month). Costs are estimates
            from {u.pricingVersion} unless the provider reported the charge (
            {u.totals.reportedRequests} of {u.totals.requests} requests).
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={`/workspaces/${workspaceId}/businesses`}>Back to workspace</Link>
        </Button>
      </div>

      <section className="grid gap-4 sm:grid-cols-3">
        <Tile label="Estimated spend this month" value={usd(u.totals.costUsd)} />
        <Tile label="Billable requests" value={String(u.totals.requests)} />
        <Tile label="Monthly budget" value={budget === null ? "No limit" : usd(budget)} />
      </section>

      {ratio !== null && (
        <div className="space-y-1">
          <div
            className="bg-muted h-2 overflow-hidden rounded-full"
            role="meter"
            aria-label="Budget used"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(ratio * 100)}
          >
            <div
              className={`h-full rounded-full ${ratio >= 1 ? "bg-red-600" : ratio >= u.limits.alertThreshold ? "bg-amber-500" : "bg-emerald-600"}`}
              style={{ width: `${ratio * 100}%` }}
            />
          </div>
          <p className="text-muted-foreground text-xs">{Math.round(ratio * 100)}% of budget used</p>
        </div>
      )}

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">By provider and operation</h2>
        {u.byProvider.length === 0 ? (
          <p className="text-muted-foreground text-sm">No billable usage recorded this month.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left">
                <tr>
                  <th className="px-3 py-2 font-medium">Provider</th>
                  <th className="px-3 py-2 font-medium">Operation</th>
                  <th className="px-3 py-2 text-right font-medium">Requests</th>
                  <th className="px-3 py-2 text-right font-medium">Tokens in / out</th>
                  <th className="px-3 py-2 text-right font-medium">Est. cost</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {u.byProvider.map((r) => (
                  <tr key={`${r.provider}-${r.operation}`}>
                    <td className="px-3 py-2">{r.provider}</td>
                    <td className="px-3 py-2">{r.operation.replaceAll("_", " ")}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.requests}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {r.inputTokens || r.outputTokens
                        ? `${r.inputTokens.toLocaleString()} / ${r.outputTokens.toLocaleString()}`
                        : "—"}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{usd(r.costUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {forecast.data && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Scheduled monitoring forecast</h2>
          <p className="text-muted-foreground text-sm">
            Projected {usd(forecast.data.projectedScheduledMonthlyUsd)} per month for enabled
            schedules. {forecast.data.note}
          </p>
          {forecast.data.businesses.some((b) => b.exceedsRequestLimit) && (
            <Alert>
              Some schedules need more requests per run than the workspace limit; those runs will be
              rejected.
            </Alert>
          )}
        </section>
      )}

      <LimitsForm workspaceId={workspaceId} initial={u.limits} canManage={canManage} />
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-4">
      <p className="text-muted-foreground text-sm">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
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
    <section className="space-y-3 rounded-lg border p-4">
      <div>
        <h2 className="font-semibold">Budget controls</h2>
        <p className="text-muted-foreground text-sm">
          Monitoring runs are checked before any provider request: a run is rejected if it needs
          more requests than the per-run limit or its estimated cost would exceed the remaining
          monthly budget.
        </p>
      </div>
      <form
        className="flex flex-wrap items-end gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({
            monthlyBudgetUsd: budget.trim() === "" ? null : Number(budget),
            maxRequestsPerRun: maxReq.trim() === "" ? null : Number(maxReq),
            alertThreshold: threshold / 100,
          });
        }}
      >
        <fieldset disabled={!canManage} className="contents">
          <label className="flex flex-col gap-1 text-sm">
            Monthly budget (USD, empty = none)
            <input
              type="number"
              min={0}
              step="0.01"
              className="bg-background h-9 w-40 rounded-md border px-2"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Max requests per run (empty = none)
            <input
              type="number"
              min={1}
              className="bg-background h-9 w-40 rounded-md border px-2"
              value={maxReq}
              onChange={(e) => setMaxReq(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Alert at (% of budget)
            <input
              type="number"
              min={10}
              max={100}
              className="bg-background h-9 w-28 rounded-md border px-2"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
            />
          </label>
        </fieldset>
        {canManage && (
          <Button type="submit" size="sm" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save limits"}
          </Button>
        )}
      </form>
      {save.error && <Alert>{save.error.message}</Alert>}
      {save.isSuccess && <Alert tone="success">Saved.</Alert>}
    </section>
  );
}
