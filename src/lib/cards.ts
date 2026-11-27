import type { Verdict } from "./compare";
import { configurationLabel, familyName } from "./families";
import { formatPrice, formatRank } from "./format";
import { METRICS } from "./metrics";
import type { RankedModel } from "./models";
import { providerBrandColor, providerInitials } from "./providers";
import type { Standing } from "./standings";
import { favoriteHex, FONT, leaderHex, metricHex, palette, positiveHex, verdictStyle, type Appearance } from "./theme";

export type { Appearance } from "./theme";

/*
 * Card artwork for Grid tiles and Detail markdown.
 *
 * Design rules: one solid surface and one hairline border per card (no gradients, glows, or shadows); hierarchy from
 * type size and three text tones; color only where it means something (the metric's hue on meters and icons, green
 * and red for comparison verdicts, amber for the #1 rank and favorites). Data is drawn with segmented meters.
 *
 * Grid tiles are shown far smaller than their 360-unit canvas (a dashboard card is ~230pt wide, a leaderboard tile
 * ~115pt), so text sizes here are chosen for the displayed size, not the canvas.
 */

export function escapeXml(text: string): string {
  return text.replace(
    /[<>&"']/g,
    (character) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[character] ?? character,
  );
}

interface TextOptions {
  size: number;
  fill: string;
  weight?: number;
  anchor?: "start" | "middle" | "end";
  tracking?: number;
}

function text(x: number, y: number, value: string, options: TextOptions): string {
  const anchor = options.anchor && options.anchor !== "start" ? ` text-anchor="${options.anchor}"` : "";
  const tracking = options.tracking ? ` letter-spacing="${options.tracking}"` : "";
  return `<text x="${x}" y="${y}"${anchor} font-family="${FONT}" font-size="${options.size}" font-weight="${options.weight ?? 400}"${tracking} fill="${options.fill}">${escapeXml(value)}</text>`;
}

/** A card surface rendered at 2x for crisp text: one solid fill, one hairline border. */
function frame(
  theme: Appearance,
  body: string,
  options: { width?: number; height?: number; radius?: number; border?: string; borderWidth?: number } = {},
): string {
  const p = palette(theme);
  const w = options.width ?? 360;
  const h = options.height ?? 202.5;
  const r = options.radius ?? 18;
  const bw = options.borderWidth ?? 1.5;
  const inset = bw / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${Math.round(h * 2)}" viewBox="0 0 ${w} ${h}">
<rect x="${inset}" y="${inset}" width="${w - bw}" height="${h - bw}" rx="${r}" fill="${p.surface}" stroke="${options.border ?? p.border}" stroke-width="${bw}"/>
${body}
</svg>`;
}

/** Places a provider logo SVG inside a card, stripping its own size so it scales into the given box. */
function embedLogo(logo: string, x: number, y: number, size: number, color: string): string {
  const svg = logo
    .replace(/<\?xml[^>]*>/g, "")
    .replace(
      /<svg\b([^>]*)>/,
      (_match, attributes: string) =>
        `<svg${attributes.replace(/\s(?:width|height|x|y|style)="[^"]*"/g, "")} x="${x}" y="${y}" width="${size}" height="${size}">`,
    );
  return `<g fill="${color}" color="${color}">${svg}</g>`;
}

/** The color to draw a provider's logo in: its brand color, or the text color for monochrome marks. */
function logoColor(creator: string, theme: Appearance): string {
  return providerBrandColor(creator)?.[theme] ?? palette(theme).text;
}

/**
 * A row of evenly spaced segments, the first `ratio` of them filled. Any measured value fills at least one segment,
 * so a real but small number never reads as empty.
 */
function meter(
  x: number,
  y: number,
  width: number,
  height: number,
  ratio: number,
  segments: number,
  fill: string,
  track: string,
): string {
  const pitch = width / segments;
  const gap = Math.min(pitch * 0.4, Math.max(1.5, pitch * 0.32));
  const segment = pitch - gap;
  const filled = ratio > 0 ? Math.max(1, Math.round(Math.min(1, ratio) * segments)) : 0;
  const radius = Math.min(segment, height) / 2 > 1.5 ? 1.5 : Math.min(segment, height) / 2;
  return Array.from({ length: segments }, (_, index) => {
    const color = index < filled ? fill : track;
    return `<rect x="${(x + index * pitch).toFixed(2)}" y="${y}" width="${segment.toFixed(2)}" height="${height}" rx="${radius}" fill="${color}"/>`;
  }).join("");
}

function truncate(value: string, maxChars: number): string {
  return value.length <= maxChars ? value : `${value.slice(0, maxChars - 1).trimEnd()}…`;
}

/** The largest font size, up to `preferred`, at which `value` fits in `width` units. */
function fitFont(value: string, width: number, preferred: number, charWidth = 0.58): number {
  return Math.max(10, Math.min(preferred, Math.floor(width / (Math.max(value.length, 1) * charWidth))));
}

function labelLines(value: string, maxChars: number, maxLines = 2): string[] {
  const words = value.split(/\s+/);
  const lines = [""];
  for (const word of words) {
    const index = lines.length - 1;
    const next = `${lines[index]} ${word}`.trim();
    if (next.length <= maxChars) lines[index] = next;
    else if (lines.length < maxLines && lines[index]) lines.push(word);
    else {
      lines[index] = truncate(next, maxChars - 1);
      break;
    }
  }
  return lines;
}

/** Shortens long configuration qualifiers so they fit on cards, e.g. "Max · Default Fallback" → "Max · DF". */
function shortConfiguration(label: string): string {
  return label.replace(/\bdefault fallback\b/gi, "DF");
}

function shortPrice(value: number): string {
  if (value === 0) return "$0";
  if (value >= 10) return `$${Number(value.toFixed(1))}`;
  if (value >= 1) return `$${Number(value.toFixed(2))}`;
  return formatPrice(value);
}

function compactPrice(input: number | null, output: number | null): string | undefined {
  if (input === null && output === null) return undefined;
  if (input !== null && output !== null) return `${shortPrice(input)} / ${shortPrice(output)}`;
  return input !== null ? `${shortPrice(input)} in` : `${shortPrice(output ?? 0)} out`;
}

function percentileRatio(rank: number | undefined, total: number): number {
  return rank !== undefined && total > 0 ? (total - rank + 1) / total : 0;
}

export function monogramSvg(creator: string, theme: Appearance): string {
  const p = palette(theme);
  const initials = providerInitials(creator);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
<rect x="1" y="1" width="62" height="62" rx="16" fill="${p.raised}" stroke="${p.border}" stroke-width="2"/>
${text(32, 41, initials, { size: initials.length > 1 ? 23 : 27, weight: 600, fill: p.secondary, anchor: "middle", tracking: -0.3 })}
</svg>`;
}

const STAR_PATH = "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z";

function star(x: number, y: number, size: number, color: string): string {
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${color}"><path d="${STAR_PATH}"/></svg>`;
}

export interface DashboardCardOptions {
  value: string;
  leaderValue: number;
  favorite?: boolean;
}

/**
 * A top-model card: provider, rank, family name, the headline score with a meter scaled to the leader, and a footer
 * with speed, price, and the configuration that earned the score.
 */
export function modelCardSvg(
  model: RankedModel,
  theme: Appearance,
  logo: string,
  options: DashboardCardOptions,
): string {
  const p = palette(theme);
  const color = metricHex(model.metric, theme);
  const family = familyName(model.name);
  const configuration = shortConfiguration(configurationLabel(model.name));
  const rankText = `#${model.rank}`;
  const rankFill = model.rank === 1 ? leaderHex(theme) : p.tertiary;
  const rankWidth = rankText.length * 10;

  // Index scores run 0–100, so the meter shows the score on that scale; the label says how far it trails #1.
  const ratio = model.value / 100;
  const delta = options.leaderValue - model.value;
  const deltaText = model.rank === 1 ? "Leader" : delta < 0.05 ? "Tied for #1" : `−${delta.toFixed(1)} vs #1`;

  const stats: string[] = [];
  if (model.speed !== null) stats.push(`${Math.round(model.speed)} t/s`);
  const price = compactPrice(model.inputPrice, model.outputPrice);
  if (price) stats.push(price);
  const footer = stats.join("  ·  ");

  return frame(
    theme,
    `${embedLogo(logo, 20, 19, 22, logoColor(model.creator, theme))}
${text(52, 36, truncate(model.creator, 18), { size: 16, weight: 500, fill: p.secondary })}
${options.favorite ? star(340 - rankWidth - 26, 22, 17, favoriteHex(theme)) : ""}
${text(340, 36, rankText, { size: 17, weight: 600, fill: rankFill, anchor: "end" })}
${text(20, 82, truncate(family, 24), { size: fitFont(family, 320, 25, 0.56), weight: 600, fill: p.text, tracking: -0.4 })}
${text(18, 150, options.value, { size: 50, weight: 600, fill: p.text, tracking: -1.8 })}
${text(340, 124, deltaText, { size: 15, weight: 500, fill: p.tertiary, anchor: "end" })}
${meter(182, 136, 158, 14, ratio, 16, color, p.track)}
${footer ? text(20, 186, footer, { size: 15, weight: 500, fill: p.tertiary }) : ""}
${configuration ? text(340, 186, truncate(configuration, footer ? 12 : 30), { size: 15, weight: 500, fill: p.tertiary, anchor: "end" }) : ""}`,
  );
}

/** The card that completes the top-five grid and opens the full leaderboard. */
export function browseCardSvg(count: number, theme: Appearance, indexVersion?: number): string {
  const p = palette(theme);
  return frame(
    theme,
    `<g fill="none" stroke="${p.secondary}" stroke-width="2.25" stroke-linecap="round">
<path d="M21 24h3M30 24h14M21 31h3M30 31h10M21 38h3M30 38h6"/>
</g>
${indexVersion ? text(340, 36, `Index v${indexVersion}`, { size: 15, weight: 500, fill: p.tertiary, anchor: "end" }) : ""}
${text(20, 112, `All ${count} models`, { size: 26, weight: 600, fill: p.text, tracking: -0.5 })}
${text(20, 140, "Browse the full leaderboard", { size: 17, fill: p.secondary })}
<circle cx="322" cy="168" r="17" fill="none" stroke="${p.border}" stroke-width="1.5"/>
<path d="M315 168h14m-5.5-5.5 5.5 5.5-5.5 5.5" fill="none" stroke="${p.text}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  );
}

/** A square search result for adding a model to the comparison. */
export function modelTileSvg(
  tile: { name: string; detail: string; logo: string; score?: string; added: boolean; creator: string },
  theme: Appearance,
): string {
  const p = palette(theme);
  const green = positiveHex(theme);
  const lines = labelLines(tile.name, 15);
  const corner = tile.added
    ? `<circle cx="312" cy="56" r="24" fill="${green}"/><path d="m301 56 7.5 7.5 14-15" fill="none" stroke="${p.surface}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
    : tile.score
      ? text(332, 66, tile.score, { size: 36, weight: 600, fill: p.secondary, anchor: "end", tracking: -0.8 })
      : "";
  const firstLine = lines.length === 2 ? 226 : 266;
  return frame(
    theme,
    `${embedLogo(tile.logo, 30, 30, 56, logoColor(tile.creator, theme))}
${corner}
${lines.map((line, index) => text(28, firstLine + index * 42, line, { size: 36, weight: 600, fill: p.text, tracking: -0.6 })).join("\n")}
${text(28, 324, truncate(shortConfiguration(tile.detail), 20), { size: fitFont(tile.detail, 304, 28, 0.55), weight: 500, fill: tile.added ? green : p.tertiary })}`,
    {
      width: 360,
      height: 360,
      radius: 28,
      border: tile.added ? green : p.border,
      borderWidth: tile.added ? 4 : 2,
    },
  );
}

/** Model details hero: identity, rank, headline value, and a meter row for every standing. Shown ~1:1 in Detail. */
export function modelDetailCardSvg(model: RankedModel, standings: Standing[], theme: Appearance, logo: string): string {
  const p = palette(theme);
  const color = metricHex(model.metric, theme);
  const family = familyName(model.name);
  const configuration = shortConfiguration(configurationLabel(model.name));
  const definition = METRICS[model.metric];
  const total = standings.find((standing) => standing.metric === model.metric)?.total ?? 0;
  const w = 460;
  const rowHeight = 46;
  const rowsTop = 178;
  const height = rowsTop + standings.length * rowHeight + 10;

  const rankText = total ? `#${model.rank} of ${total}` : `#${model.rank}`;
  const percentile = total > 0 ? Math.max(1, Math.ceil((model.rank / total) * 100)) : undefined;
  const hero = definition.format(model.value);
  const subtitle = [model.creator, configuration].filter(Boolean).join(" · ");

  const rows = standings
    .map((standing, index) => {
      const y = rowsTop + index * rowHeight;
      const active = standing.metric === model.metric;
      const measured = standing.rank !== undefined;
      const hue = metricHex(standing.metric, theme);
      const rank = measured ? formatRank(standing.rank, standing.total) : "Not measured";
      return `${index ? `<line x1="24" y1="${y - 6}" x2="${w - 24}" y2="${y - 6}" stroke="${p.hairline}" stroke-width="1"/>` : ""}
<circle cx="28" cy="${y + 10}" r="3.5" fill="${measured ? hue : p.track}"/>
${text(40, y + 15, METRICS[standing.metric].title, { size: 14, weight: active ? 600 : 500, fill: active ? p.text : p.secondary })}
${text(w - 132, y + 15, METRICS[standing.metric].format(standing.value), { size: 14, weight: 600, fill: measured ? p.text : p.tertiary, anchor: "end" })}
${text(w - 24, y + 15, rank, { size: 13, fill: p.tertiary, anchor: "end" })}
${meter(40, y + 26, w - 64, 4, percentileRatio(standing.rank, standing.total), 30, measured ? hue : p.track, p.track)}`;
    })
    .join("\n");

  return frame(
    theme,
    `${embedLogo(logo, 24, 24, 28, logoColor(model.creator, theme))}
${text(64, 36, truncate(subtitle, 44), { size: 13, weight: 500, fill: p.secondary })}
${text(64, 56, truncate(family, 30), { size: fitFont(family, w - 200, 20, 0.56), weight: 600, fill: p.text, tracking: -0.3 })}
${text(w - 24, 46, rankText, { size: 14, weight: 600, fill: model.rank === 1 ? leaderHex(theme) : p.secondary, anchor: "end" })}
<line x1="24" y1="78" x2="${w - 24}" y2="78" stroke="${p.hairline}" stroke-width="1"/>
${text(22, 128, hero, { size: fitFont(hero, 220, 44, 0.58), weight: 600, fill: p.text, tracking: -1.5 })}
${text(24, 150, definition.title, { size: 13, weight: 600, fill: color })}
${percentile !== undefined ? text(w - 24, 128, `Top ${percentile}%`, { size: 22, weight: 600, fill: p.text, anchor: "end", tracking: -0.4 }) : ""}
${percentile !== undefined ? text(w - 24, 150, "of all configurations", { size: 13, fill: p.tertiary, anchor: "end" }) : ""}
<line x1="24" y1="166" x2="${w - 24}" y2="166" stroke="${p.hairline}" stroke-width="1"/>
${rows}`,
    { width: w, height, radius: 16, borderWidth: 1 },
  );
}

/** The header shown above the standings in the list's side panel. Shown ~1:1. */
export function modelMiniCardSvg(model: RankedModel, total: number, theme: Appearance, logo: string): string {
  const p = palette(theme);
  const color = metricHex(model.metric, theme);
  const family = familyName(model.name);
  const w = 420;
  const h = 116;
  const rankText = total ? `#${model.rank} of ${total}` : `#${model.rank}`;
  const value = METRICS[model.metric].format(model.value);
  return frame(
    theme,
    `${embedLogo(logo, 18, 18, 24, logoColor(model.creator, theme))}
${text(52, 29, truncate(model.creator, 30), { size: 12, weight: 500, fill: p.secondary })}
${text(52, 46, truncate(family, 28), { size: fitFont(family, w - 180, 17, 0.56), weight: 600, fill: p.text, tracking: -0.2 })}
${text(w - 18, 38, rankText, { size: 13, weight: 600, fill: model.rank === 1 ? leaderHex(theme) : p.secondary, anchor: "end" })}
${text(16, 98, value, { size: fitFont(value, 140, 30, 0.58), weight: 600, fill: p.text, tracking: -1 })}
${text(170, 80, METRICS[model.metric].title, { size: 12, weight: 600, fill: color })}
${meter(170, 89, w - 188, 9, percentileRatio(model.rank, total), 28, color, p.track)}`,
    { width: w, height: h, radius: 14, borderWidth: 1 },
  );
}

export type ComparisonShape = "wide" | "portrait" | "tall";

export interface ComparisonValue {
  label: string;
  value: string;
  verdict: Verdict;
  ratio: number;
}

export interface ComparisonCard {
  name: string;
  creator: string;
  configuration: string;
  logo: string;
  wins: number;
  comparable: boolean;
  values: ComparisonValue[];
}

interface ComparisonLayout {
  height: number;
  margin: number;
  inlineHeader: boolean;
  logo: number;
  nameSize: number;
  nameChars: number;
  configSize: number;
  configChars: number;
  gap: number;
  columns: number;
  labelSize: number;
  valueSize: number;
  winsSize: number;
  padding: number;
  meter: boolean;
}

/** Text sizes grow as columns narrow, since narrower cards are shown smaller. */
const COMPARISON_LAYOUTS: Record<ComparisonShape, ComparisonLayout> = {
  wide: {
    height: 270,
    margin: 18,
    inlineHeader: true,
    logo: 30,
    nameSize: 21,
    nameChars: 20,
    configSize: 14,
    configChars: 30,
    gap: 8,
    columns: 2,
    labelSize: 12,
    valueSize: 22,
    winsSize: 14,
    padding: 10,
    meter: false,
  },
  portrait: {
    height: 480,
    margin: 20,
    inlineHeader: false,
    logo: 34,
    nameSize: 27,
    nameChars: 18,
    configSize: 16,
    configChars: 30,
    gap: 10,
    columns: 2,
    labelSize: 16,
    valueSize: 31,
    winsSize: 16,
    padding: 12,
    meter: true,
  },
  tall: {
    height: 640,
    margin: 22,
    inlineHeader: false,
    logo: 38,
    nameSize: 31,
    nameChars: 16,
    configSize: 19,
    configChars: 24,
    gap: 10,
    columns: 1,
    labelSize: 19,
    valueSize: 30,
    winsSize: 19,
    padding: 16,
    meter: true,
  },
};

/** One column of a side-by-side comparison: identity, number of category wins, and a cell per metric. */
export function comparisonCardSvg(card: ComparisonCard, theme: Appearance, shape: ComparisonShape): string {
  const p = palette(theme);
  const layout = COMPARISON_LAYOUTS[shape];
  const { margin, columns, gap } = layout;
  const green = positiveHex(theme);

  const winsText = card.wins === 1 ? "1 best" : `${card.wins} best`;
  const wins = card.comparable
    ? text(360 - margin, margin + layout.logo * 0.68, winsText, {
        size: layout.winsSize,
        weight: 600,
        fill: card.wins > 0 ? green : p.tertiary,
        anchor: "end",
      })
    : "";

  let header: string;
  let top: number;
  if (layout.inlineHeader) {
    const textX = margin + layout.logo + 12;
    const width = 360 - textX - margin - (card.comparable ? 64 : 0);
    top = margin + 50;
    header = `${embedLogo(card.logo, margin, margin + 2, layout.logo, logoColor(card.creator, theme))}
${wins}
${text(textX, margin + 17, truncate(card.name, layout.nameChars), { size: fitFont(card.name, width, layout.nameSize, 0.56), weight: 600, fill: p.text, tracking: -0.3 })}
${text(textX, margin + 36, truncate(shortConfiguration(card.configuration), layout.configChars), { size: layout.configSize, fill: p.tertiary })}`;
  } else {
    const lines = labelLines(card.name, layout.nameChars);
    const lineGap = layout.nameSize + 5;
    const firstLine = margin + layout.logo + layout.nameSize + 10;
    const configY = firstLine + (lines.length - 1) * lineGap + layout.configSize + 10;
    top = configY + 22;
    header = `${embedLogo(card.logo, margin, margin, layout.logo, logoColor(card.creator, theme))}
${wins}
${lines.map((line, index) => text(margin, firstLine + index * lineGap, line, { size: fitFont(line, 360 - margin * 2, layout.nameSize, 0.56), weight: 600, fill: p.text, tracking: -0.5 })).join("\n")}
${text(margin, configY, truncate(shortConfiguration(card.configuration), layout.configChars), { size: layout.configSize, fill: p.tertiary })}`;
  }

  const rows = Math.ceil(card.values.length / columns);
  const w = (360 - margin * 2 - gap * (columns - 1)) / columns;
  const h = (layout.height - top - margin - gap * (rows - 1)) / rows;
  const pad = layout.padding;
  const meterHeight = columns === 1 ? 5 : 6;

  const cells = card.values.map((value, index) => {
    const x = margin + (index % columns) * (w + gap);
    const y = top + Math.floor(index / columns) * (h + gap);
    const style = verdictStyle(value.verdict, theme);
    const measured = value.verdict !== "missing";
    const dot = style.marked
      ? `<circle cx="${x + w - pad - 3.5}" cy="${y + pad + layout.labelSize * 0.4}" r="${columns === 1 ? 5 : 4}" fill="${style.value}"/>`
      : "";
    const background = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${p.raised}"/>`;

    if (columns === 1) {
      // A single wide column: label left, value right on one line, meter underneath.
      const baseline = y + (h - meterHeight - 10) / 2 + layout.valueSize * 0.36;
      const valueSize = fitFont(value.value, w * 0.45, layout.valueSize, 0.6);
      return `${background}
${text(x + pad, baseline, value.label, { size: layout.labelSize, weight: 500, fill: p.secondary })}
${text(x + w - pad - (style.marked ? 18 : 0), baseline, value.value, { size: valueSize, weight: 600, fill: style.value, anchor: "end", tracking: -0.6 })}
${style.marked ? `<circle cx="${x + w - pad - 5}" cy="${baseline - layout.valueSize * 0.34}" r="5" fill="${style.value}"/>` : ""}
${measured ? meter(x + pad, y + h - pad - meterHeight + 4, w - pad * 2, meterHeight, value.ratio, 16, style.meter, p.track) : ""}`;
    }

    const labelY = y + pad + layout.labelSize * 0.75;
    const valueY = labelY + 8 + layout.valueSize * 0.74;
    return `${background}
${dot}
${text(x + pad, labelY, value.label, { size: layout.labelSize, weight: 500, fill: p.tertiary })}
${text(x + pad, valueY, value.value, { size: fitFont(value.value, w - pad * 2, layout.valueSize, 0.6), weight: 600, fill: style.value, tracking: -0.6 })}
${layout.meter && measured ? meter(x + pad, y + h - pad - meterHeight, w - pad * 2, meterHeight, value.ratio, 10, style.meter, p.track) : ""}`;
  });

  return frame(theme, `${header}\n${cells.join("\n")}`, {
    height: layout.height,
    borderWidth: shape === "wide" ? 1.5 : 2,
  });
}
