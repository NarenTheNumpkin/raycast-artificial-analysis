import type { Verdict } from "./compare";
import type { MetricKey } from "./metrics";

export type Appearance = "light" | "dark";

export const FONT =
  "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif";

/**
 * Flat surface tokens. Every card is one solid fill with a single hairline border: no gradients, glows, or shadows.
 * Text runs on three steps (text, secondary, tertiary) so hierarchy comes from type, not decoration.
 */
export interface SurfacePalette {
  surface: string;
  raised: string;
  border: string;
  hairline: string;
  text: string;
  secondary: string;
  tertiary: string;
  track: string;
  ink: string;
}

export function palette(theme: Appearance): SurfacePalette {
  return theme === "dark"
    ? {
        surface: "#1d1d20",
        raised: "#26262a",
        border: "#2e2e33",
        hairline: "#2a2a2f",
        text: "#f4f4f5",
        secondary: "#a1a1aa",
        tertiary: "#6e6e77",
        track: "#34343a",
        ink: "#f4f4f5",
      }
    : {
        surface: "#ffffff",
        raised: "#f5f5f6",
        border: "#e4e4e7",
        hairline: "#ececef",
        text: "#18181b",
        secondary: "#52525b",
        tertiary: "#a1a1aa",
        track: "#e4e4e7",
        ink: "#18181b",
      };
}

interface DualColor {
  dark: string;
  light: string;
}

/** One quiet hue per metric, used only for small marks: meters, icons, and the active metric label. */
const METRIC_HEX: Record<MetricKey, DualColor> = {
  intelligence: { dark: "#8b9cff", light: "#4655d4" },
  coding: { dark: "#c29bff", light: "#7c3aed" },
  speed: { dark: "#ffa94d", light: "#c2410c" },
  latency: { dark: "#ff7eb3", light: "#be185d" },
  inputPrice: { dark: "#4fd18b", light: "#15803d" },
  outputPrice: { dark: "#4fd18b", light: "#15803d" },
};

export function metricHex(metric: MetricKey, theme: Appearance): string {
  return METRIC_HEX[metric][theme];
}

/** The leader's rank is drawn in amber; every other rank stays neutral so the podium never shouts. */
export function leaderHex(theme: Appearance): string {
  return theme === "dark" ? "#fbbf24" : "#b45309";
}

export function favoriteHex(theme: Appearance): string {
  return theme === "dark" ? "#fbbf24" : "#d97706";
}

export function positiveHex(theme: Appearance): string {
  return theme === "dark" ? "#4fd18b" : "#15803d";
}

export function negativeHex(theme: Appearance): string {
  return theme === "dark" ? "#ff6b6b" : "#c81e1e";
}

export interface VerdictStyle {
  value: string;
  meter: string;
  /** Whether the cell gets a verdict dot beside its value. */
  marked: boolean;
}

/** Best and worst values are carried by text color and a small dot; cells themselves stay neutral. */
export function verdictStyle(verdict: Verdict, theme: Appearance): VerdictStyle {
  const p = palette(theme);
  switch (verdict) {
    case "best":
      return { value: positiveHex(theme), meter: positiveHex(theme), marked: true };
    case "worst":
      return { value: negativeHex(theme), meter: negativeHex(theme), marked: true };
    case "missing":
      return { value: p.tertiary, meter: p.track, marked: false };
    default:
      return { value: p.text, meter: p.secondary, marked: false };
  }
}
