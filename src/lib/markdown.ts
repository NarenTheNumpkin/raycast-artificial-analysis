import { METRICS } from "./metrics";
import type { RankedModel } from "./models";
import type { Standing } from "./standings";

/** Escapes API text so it renders literally in Raycast markdown. */
export function escapeMarkdown(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/[\\`*_{}[\]<>!|#$]/g, "\\$&");
}

function notes(standings: Standing[]): string {
  const shown = new Set(standings.map(({ metric }) => metric));
  return [
    shown.has("inputPrice") || shown.has("outputPrice") ? "Prices are USD per 1M tokens." : "",
    shown.has("speed") || shown.has("latency") ? "Speed and latency are medians across providers." : "",
    "Ranks compare all evaluated configurations.",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Model details Markdown: retina visual Hero + Percentile Scorecard SVG followed by compact notes. */
export function modelDetailsMarkdown(
  model: RankedModel,
  standings: Standing[],
  cardUrl: string,
  warning?: string,
): string {
  const alt = `${escapeMarkdown(model.name)} — ${METRICS[model.metric].title}`;
  return [`![${alt}](${cardUrl})`, warning ? `> ${escapeMarkdown(warning)}` : "", `*${notes(standings)}*`]
    .filter(Boolean)
    .join("\n\n");
}
