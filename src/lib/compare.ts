import { finiteMetric, type Model } from "./models";
import { METRIC_ORDER, METRICS, type MetricKey } from "./metrics";

export type Verdict = "best" | "worst" | "neutral" | "missing";

export interface ComparedValue {
  model: Model;
  value: number | null;
  verdict: Verdict;
  /** Relative performance ratio in [0.08, 1] compared to the best value in this group, or 0 when unmeasured. */
  ratio: number;
}

/**
 * Marks which compared models are best and worst on a metric, respecting whether higher or lower is better.
 * Nothing is marked when fewer than two models have a measurement or when every measurement is equal.
 */
export function compareMetric(models: Model[], metric: MetricKey): ComparedValue[] {
  const definition = METRICS[metric];
  const values = models.map((model) => {
    const value = finiteMetric(model[metric]);
    return value === null || (definition.nonnegative && value < 0) ? null : value;
  });
  const measured = values.filter((value): value is number => value !== null);
  const high = measured.length ? Math.max(...measured) : 0;
  const low = measured.length ? Math.min(...measured) : 0;
  const comparable = measured.length >= 2 && high !== low;
  const best = definition.direction === "descending" ? high : low;
  const worst = definition.direction === "descending" ? low : high;
  return models.map((model, index) => {
    const value = values[index];
    let verdict: Verdict = "neutral";
    if (value === null) verdict = "missing";
    else if (comparable && value === best) verdict = "best";
    else if (comparable && value === worst) verdict = "worst";

    let ratio = 0;
    if (value !== null) {
      if (!comparable) {
        ratio = 0.72;
      } else if (definition.direction === "descending") {
        ratio = high > 0 ? Math.max(0.12, Math.min(1, value / high)) : 0.72;
      } else if (value === 0) {
        ratio = 1;
      } else if (low === 0) {
        ratio = Math.max(0.12, Math.min(1, 1 - value / (high * 1.15)));
      } else {
        ratio = Math.max(0.12, Math.min(1, low / value));
      }
    }
    return { model, value, verdict, ratio };
  });
}

/** Counts how many metrics each model holds the sole or tied best verdict on. */
export function countComparisonWins(models: Model[]): number[] {
  const wins = models.map(() => 0);
  for (const metric of METRIC_ORDER) {
    const row = compareMetric(models, metric);
    row.forEach((entry, index) => {
      if (entry.verdict === "best") wins[index] += 1;
    });
  }
  return wins;
}
