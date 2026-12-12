import {
  competitorMetrics,
  computeMetrics,
  groupBy,
  METRICS_VERSION,
  promptPerformance,
  topCitedDomains,
  type MetricObservation,
  type Rate,
  type VisibilityMetrics,
} from "./metrics";

/** Module 16 report types. Each selects which sections a report contains. */
export const REPORT_TYPES = [
  "visibility_audit",
  "weekly_summary",
  "monthly_competitive",
  "platform_comparison",
  "prompt_performance",
  "citation_analysis",
  "action_plan",
] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  visibility_audit: "AI visibility audit",
  weekly_summary: "Weekly visibility summary",
  monthly_competitive: "Monthly competitive report",
  platform_comparison: "Platform comparison",
  prompt_performance: "Prompt performance report",
  citation_analysis: "Citation analysis",
  action_plan: "AI optimization action plan",
};

/** How often a report schedule repeats. Calendar arithmetic for `next_run_at` lives in SQL. */
export const REPORT_SCHEDULE_FREQUENCIES = ["weekly", "monthly"] as const;
export type ReportScheduleFrequency = (typeof REPORT_SCHEDULE_FREQUENCIES)[number];

export const REPORT_SCHEDULE_FREQUENCY_LABELS: Record<ReportScheduleFrequency, string> = {
  weekly: "Every week",
  monthly: "Every month",
};

/** Length of the period a scheduled report covers, in days. */
export const REPORT_SCHEDULE_PERIOD_DAYS: Record<ReportScheduleFrequency, number> = {
  weekly: 7,
  monthly: 30,
};

/** Default monitoring period per type, in days. */
export const REPORT_DEFAULT_DAYS: Record<ReportType, number> = {
  visibility_audit: 30,
  weekly_summary: 7,
  monthly_competitive: 30,
  platform_comparison: 30,
  prompt_performance: 30,
  citation_analysis: 30,
  action_plan: 30,
};

type Section = "platforms" | "competitors" | "prompts" | "citations" | "recommendations";

const SECTIONS: Record<ReportType, Section[]> = {
  visibility_audit: ["platforms", "competitors", "prompts", "citations", "recommendations"],
  weekly_summary: ["platforms", "competitors"],
  monthly_competitive: ["competitors", "prompts"],
  platform_comparison: ["platforms"],
  prompt_performance: ["prompts"],
  citation_analysis: ["citations"],
  action_plan: ["recommendations", "prompts"],
};

export const REPORT_VERSION = "report-1";

export interface ReportRecommendation {
  id: string;
  title: string;
  category: string;
  priority: string;
  effort: string;
  status: string;
  confidence: number;
  observedFact: string;
  suggestedActions: string[];
  uncertainty: string;
}

export interface ReportInput {
  type: ReportType;
  business: {
    name: string;
    website: string | null;
    category: string | null;
    country: string | null;
  };
  periodStart: string;
  periodEnd: string;
  observations: MetricObservation[];
  recommendations: ReportRecommendation[];
  generatedAt: string;
}

export interface ReportSegment {
  mode: string;
  cohort: string;
  overview: VisibilityMetrics;
  platforms?: Array<{ provider: string; metrics: VisibilityMetrics }>;
  competitors?: ReturnType<typeof competitorMetrics>;
  prompts?: ReturnType<typeof promptPerformance>;
  citations?: ReturnType<typeof topCitedDomains>;
}

/**
 * Frozen report content. Stored once at generation time so historical reports never change when
 * new observations arrive. Modes and cohorts are separate segments and are never merged.
 */
export interface ReportSnapshot {
  version: string;
  metricsVersion: string;
  type: ReportType;
  title: string;
  generatedAt: string;
  period: { start: string; end: string };
  business: ReportInput["business"];
  methodology: {
    providers: string[];
    modes: string[];
    cohorts: string[];
    prompts: number;
    observations: { total: number; valid: number; failed: number; unclassified: number };
    notes: string[];
  };
  executiveSummary: string[];
  segments: ReportSegment[];
  recommendations?: ReportRecommendation[];
  limitations: string[];
}

const pct = (r: Rate) => (r.value === null ? "n/a" : `${Math.round(r.value * 100)}%`);
const sorted = (values: Iterable<string>) => [...new Set(values)].sort();

export function buildReportSnapshot(input: ReportInput): ReportSnapshot {
  const sections = SECTIONS[input.type];
  const rows = input.observations;
  const overall = computeMetrics(rows);
  const segments: ReportSegment[] = [];
  for (const [key, list] of groupBy(rows, (r) => `${r.mode}|${r.cohort}`)) {
    const [mode, cohort] = key.split("|") as [string, string];
    const seg: ReportSegment = { mode, cohort, overview: computeMetrics(list) };
    if (sections.includes("platforms"))
      seg.platforms = [...groupBy(list, (r) => r.provider)]
        .map(([provider, l]) => ({ provider, metrics: computeMetrics(l) }))
        .sort((a, b) => a.provider.localeCompare(b.provider));
    if (sections.includes("competitors")) seg.competitors = competitorMetrics(list);
    if (sections.includes("prompts")) seg.prompts = promptPerformance(list);
    if (sections.includes("citations")) seg.citations = topCitedDomains(list);
    segments.push(seg);
  }
  segments.sort((a, b) => `${a.mode}${a.cohort}`.localeCompare(`${b.mode}${b.cohort}`));

  const summary: string[] = [];
  if (rows.length === 0) {
    summary.push("No monitoring observations were recorded in this period.");
  }
  for (const s of segments) {
    const m = s.overview;
    const label = `${s.mode.replace("_", "-")}, ${s.cohort.replace("_", "-")} queries`;
    summary.push(
      `${label}: ${input.business.name} was mentioned in ${pct(m.mentionRate)} and recommended in ${pct(m.recommendationRate)} of ${m.sample.valid} valid responses (share of voice ${pct(m.shareOfVoice)}).${m.sample.small ? " Small sample: treat as directional." : ""}`,
    );
    const leader = s.competitors?.[0];
    if (leader && (leader.shareOfVoice.value ?? 0) > (m.shareOfVoice.value ?? 0))
      summary.push(`${label}: ${leader.name} leads share of voice at ${pct(leader.shareOfVoice)}.`);
  }
  const open = input.recommendations.filter(
    (r) => r.status !== "dismissed" && r.status !== "completed",
  );
  if (sections.includes("recommendations") && open.length)
    summary.push(`${open.length} open recommendation${open.length === 1 ? "" : "s"} to review.`);

  const limitations = [
    "AI model answers vary between runs and over time; figures describe the observed sample only.",
    "Model-only and web-grounded results, and branded and non-branded queries, are reported separately and never combined.",
    "Failed and unclassified responses are excluded from rates; sample sizes are shown for every figure.",
    "Classification is rule-based and can misread ambiguous wording; corrected classifications are used where available.",
    "Citations show which sources a model referenced, not why it gave an answer; observed changes are correlations, not proven causes.",
  ];
  if (overall.sample.small)
    limitations.unshift(
      `Only ${overall.sample.valid} valid responses in this period (below 30): results are directional.`,
    );

  return {
    version: REPORT_VERSION,
    metricsVersion: METRICS_VERSION,
    type: input.type,
    title: `${REPORT_TYPE_LABELS[input.type]}: ${input.business.name}`,
    generatedAt: input.generatedAt,
    period: { start: input.periodStart, end: input.periodEnd },
    business: input.business,
    methodology: {
      providers: sorted(rows.map((r) => r.provider)),
      modes: sorted(rows.map((r) => r.mode)),
      cohorts: sorted(rows.map((r) => r.cohort)),
      prompts: new Set(rows.map((r) => r.promptId)).size,
      observations: {
        total: rows.length,
        valid: overall.sample.valid,
        failed: overall.sample.failed,
        unclassified: overall.sample.unclassified,
      },
      notes: [
        `Metrics definition ${METRICS_VERSION}.`,
        "Mention = exact, verified-alias or strong contextual match. Recommendation = explicitly recommended, not merely listed.",
        "Positions are taken only from explicitly numbered lists.",
      ],
    },
    executiveSummary: summary,
    segments,
    ...(sections.includes("recommendations") ? { recommendations: input.recommendations } : {}),
    limitations,
  };
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  // Neutralise spreadsheet formula injection and quote when needed.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};
const rateCells = (r: Rate) => [r.value === null ? "" : r.value.toFixed(4), r.count, r.sample];

/** Long-format metric export: one row per segment × subject × metric. */
export function reportToCsv(snapshot: ReportSnapshot): string {
  const lines = [
    ["mode", "cohort", "scope", "subject", "metric", "value", "count", "sample"].join(","),
  ];
  const push = (seg: ReportSegment, scope: string, subject: string, metric: string, r: Rate) =>
    lines.push(
      [seg.mode, seg.cohort, scope, subject, metric, ...rateCells(r)].map(csvCell).join(","),
    );
  const metricRows = (seg: ReportSegment, scope: string, subject: string, m: VisibilityMetrics) => {
    push(seg, scope, subject, "mention_rate", m.mentionRate);
    push(seg, scope, subject, "recommendation_rate", m.recommendationRate);
    push(seg, scope, subject, "share_of_voice", m.shareOfVoice);
    push(seg, scope, subject, "top_three_presence", m.topThreePresence);
    push(seg, scope, subject, "negative_rate", m.negativeRate);
  };
  for (const seg of snapshot.segments) {
    metricRows(seg, "overall", snapshot.business.name, seg.overview);
    for (const p of seg.platforms ?? []) metricRows(seg, "provider", p.provider, p.metrics);
    for (const c of seg.competitors ?? []) {
      push(seg, "competitor", c.name, "mention_rate", c.mentionRate);
      push(seg, "competitor", c.name, "recommendation_rate", c.recommendationRate);
      push(seg, "competitor", c.name, "share_of_voice", c.shareOfVoice);
    }
    for (const p of seg.prompts ?? []) {
      push(seg, "prompt", p.promptText, "mention_rate", p.mentionRate);
      push(seg, "prompt", p.promptText, "recommendation_rate", p.recommendationRate);
    }
    for (const c of seg.citations ?? [])
      lines.push(
        [
          seg.mode,
          seg.cohort,
          "citation",
          c.domain,
          `cited_responses:${c.sourceType}`,
          "",
          c.responses,
          "",
        ]
          .map(csvCell)
          .join(","),
      );
  }
  return lines.join("\n") + "\n";
}
