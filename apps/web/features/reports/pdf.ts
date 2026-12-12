import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { ReportSnapshot } from "@avp/shared";

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

function printable(value: string) {
  return value
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2022/g, "*")
    .replace(/\u2026/g, "...")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7e]/g, "?");
}

function rate(value: number | null) {
  return value === null ? "n/a" : `${Math.round(value * 100)}%`;
}

/** Creates a compact, paginated PDF from the immutable report snapshot. */
export async function generateReportPdf(snapshot: ReportSnapshot): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(snapshot.title);
  pdf.setSubject(`${snapshot.business.name} AI visibility report`);
  pdf.setCreator("AI Visibility Intelligence");
  pdf.setProducer("AI Visibility Intelligence");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let cursor = PAGE_HEIGHT - MARGIN;
  const ensureSpace = (height: number) => {
    if (cursor - height < MARGIN) {
      page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      cursor = PAGE_HEIGHT - MARGIN;
    }
  };
  const drawLine = (
    text: string,
    options: { size?: number; strong?: boolean; color?: ReturnType<typeof rgb> } = {},
  ) => {
    const size = options.size ?? 10;
    const font = options.strong ? bold : regular;
    const safe = printable(text);
    const words = safe.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (current && font.widthOfTextAtSize(candidate, size) > CONTENT_WIDTH) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    const leading = size * 1.45;
    for (const line of lines) {
      ensureSpace(leading);
      page.drawText(line, {
        x: MARGIN,
        y: cursor - size,
        size,
        font,
        color: options.color ?? rgb(0.12, 0.16, 0.22),
      });
      cursor -= leading;
    }
  };
  const gap = (height = 7) => {
    ensureSpace(height);
    cursor -= height;
  };
  const heading = (text: string) => {
    gap(9);
    drawLine(text, { size: 13, strong: true, color: rgb(0.08, 0.3, 0.45) });
  };

  drawLine(snapshot.title, { size: 21, strong: true, color: rgb(0.04, 0.21, 0.32) });
  gap(5);
  drawLine(`Business: ${snapshot.business.name}`, { size: 11, strong: true });
  drawLine(`Website: ${snapshot.business.website ?? "Not provided"}`);
  drawLine(`Period: ${snapshot.period.start.slice(0, 10)} to ${snapshot.period.end.slice(0, 10)}`);
  drawLine(`Generated: ${snapshot.generatedAt.replace("T", " ").slice(0, 19)} UTC`);

  heading("Executive summary");
  for (const line of snapshot.executiveSummary) drawLine(`* ${line}`);

  heading("Methodology and sample");
  drawLine(`Providers: ${snapshot.methodology.providers.join(", ") || "none"}`);
  drawLine(`Modes: ${snapshot.methodology.modes.join(", ") || "none"}`);
  drawLine(`Cohorts: ${snapshot.methodology.cohorts.join(", ") || "none"}`);
  drawLine(`Prompts: ${snapshot.methodology.prompts}`);
  drawLine(
    `Responses: ${snapshot.methodology.observations.total} total; ${snapshot.methodology.observations.valid} valid; ${snapshot.methodology.observations.failed} failed; ${snapshot.methodology.observations.unclassified} unclassified`,
  );
  for (const note of snapshot.methodology.notes) drawLine(`* ${note}`);

  for (const segment of snapshot.segments) {
    heading(`${segment.mode.replaceAll("_", "-")} / ${segment.cohort.replaceAll("_", "-")}`);
    drawLine(
      `Overall: mentioned ${rate(segment.overview.mentionRate.value)}; recommended ${rate(segment.overview.recommendationRate.value)}; share of voice ${rate(segment.overview.shareOfVoice.value)}; top 3 ${rate(segment.overview.topThreePresence.value)}; valid responses ${segment.overview.sample.valid}`,
    );
    for (const provider of segment.platforms ?? []) {
      drawLine(
        `Provider ${provider.provider}: mentioned ${rate(provider.metrics.mentionRate.value)}; recommended ${rate(provider.metrics.recommendationRate.value)}; share of voice ${rate(provider.metrics.shareOfVoice.value)}; valid ${provider.metrics.sample.valid}`,
      );
    }
    for (const competitor of segment.competitors ?? []) {
      drawLine(
        `Competitor ${competitor.name}: mentioned ${rate(competitor.mentionRate.value)}; recommended ${rate(competitor.recommendationRate.value)}; share of voice ${rate(competitor.shareOfVoice.value)}`,
      );
    }
    for (const prompt of segment.prompts ?? []) {
      drawLine(
        `Prompt ${prompt.promptText}: mentioned ${rate(prompt.mentionRate.value)} (${prompt.mentionRate.sample} responses); recommended ${rate(prompt.recommendationRate.value)}`,
      );
    }
    for (const citation of segment.citations ?? []) {
      drawLine(
        `Citation ${citation.domain} (${citation.sourceType}): ${citation.responses} responses`,
      );
    }
  }

  for (const recommendation of snapshot.recommendations ?? []) {
    heading(recommendation.title);
    drawLine(
      `${recommendation.category} / ${recommendation.priority} priority / ${recommendation.effort} effort / ${recommendation.status} / confidence ${Math.round(recommendation.confidence * 100)}%`,
    );
    drawLine(`Observed: ${recommendation.observedFact}`);
    for (const action of recommendation.suggestedActions) drawLine(`Action: ${action}`);
    drawLine(`Uncertainty: ${recommendation.uncertainty}`);
  }

  heading("Limitations");
  for (const limitation of snapshot.limitations) drawLine(`* ${limitation}`);

  const pages = pdf.getPages();
  pages.forEach((currentPage, index) => {
    currentPage.drawText(`${snapshot.version} | Page ${index + 1} of ${pages.length}`, {
      x: MARGIN,
      y: 24,
      size: 8,
      font: regular,
      color: rgb(0.4, 0.44, 0.48),
    });
  });
  return pdf.save();
}
