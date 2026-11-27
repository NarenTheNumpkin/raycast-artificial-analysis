import { Color, Detail, environment, Icon, List } from "@raycast/api";
import { Fragment, useMemo } from "react";
import { failureMessage, useNow, useRankingsData } from "../hooks/use-rankings";
import { modelDetailCardSvg, modelMiniCardSvg } from "../lib/cards";
import { configurationLabel, familyName, splitModelName } from "../lib/families";
import {
  detailMetrics,
  formatAge,
  formatPrice,
  formatRetrievedAt,
  formatStanding,
  modelUrl,
  type MetricPreferences,
} from "../lib/format";
import { logoSvg, providerIcon, svgMarkdownUrl } from "../lib/images";
import { modelDetailsMarkdown } from "../lib/markdown";
import { METRIC_GROUPS, METRICS, type MetricKey } from "../lib/metrics";
import { findRanked, type RankedModel } from "../lib/models";
import { buildStandings, standingsFor, type StandingsTable } from "../lib/standings";
import { metricColor } from "./leaderboards";
import { ModelActions } from "./model-actions";
import { Setup } from "./setup";

function rankBadgeColor(rank: number): Color {
  switch (rank) {
    case 1:
      return Color.Yellow;
    case 2:
      return Color.PrimaryText;
    case 3:
      return Color.Orange;
    default:
      return Color.Blue;
  }
}

export function ModelDetails({ modelId, metric }: { modelId: string; metric: MetricKey }) {
  const data = useRankingsData();
  const now = useNow();
  const appearance = environment.appearance;
  const standings = useMemo(() => buildStandings(data.snapshot?.models ?? []), [data.snapshot]);
  // Falls back to a metric the model has, e.g. when a comparison opens a model without the requested score.
  const model = useMemo(
    () => findRanked(data.snapshot?.models ?? [], modelId, metric),
    [data.snapshot, modelId, metric],
  );
  const rows = useMemo(
    () => (model ? standingsFor(model, standings, detailMetrics(data.preferences, model.metric)) : []),
    [model, standings, data.preferences],
  );
  const cardUrl = useMemo(() => {
    if (!model) return "";
    return svgMarkdownUrl(modelDetailCardSvg(model, rows, appearance, logoSvg(model.creator)), 445);
  }, [model, rows, appearance]);

  if (data.needsApiKey) return <Setup />;
  if (!model || !data.snapshot) {
    return (
      <Detail
        isLoading={data.isLoading}
        markdown={
          data.isLoading
            ? "Loading model…"
            : "# Model Unavailable\n\nThis configuration has no measurements in the latest data."
        }
        actions={<ModelActions data={data} />}
      />
    );
  }

  const warning = failureMessage(data);
  const { family, qualifiers } = splitModelName(model.name);
  const activeStanding = rows.find((standing) => standing.metric === model.metric);
  const total = activeStanding?.total ?? 0;
  const percentile = total > 0 ? Math.max(1, Math.ceil((model.rank / total) * 100)) : undefined;
  const isFavorite = data.favorites.ids.has(model.id);
  const isComparing = data.comparison.ids.has(model.id);
  const showPrice = data.preferences.showPrice || model.metric === "inputPrice" || model.metric === "outputPrice";
  const showSpeed = data.preferences.showSpeed || model.metric === "speed";
  const hasPrice = showPrice && (model.inputPrice !== null || model.outputPrice !== null);

  return (
    <Detail
      navigationTitle={family}
      isLoading={data.isLoading}
      markdown={modelDetailsMarkdown(
        model,
        rows,
        cardUrl,
        warning && `Couldn’t refresh: ${warning} Showing the last saved data.`,
      )}
      metadata={
        <Detail.Metadata>
          <Detail.Metadata.Label title="Provider" text={model.creator} icon={providerIcon(model.creator)} />
          {qualifiers.length ? (
            <Detail.Metadata.TagList title="Configuration">
              {qualifiers.map((qualifier) => (
                <Detail.Metadata.TagList.Item key={qualifier} text={qualifier} color={Color.SecondaryText} />
              ))}
            </Detail.Metadata.TagList>
          ) : null}
          <Detail.Metadata.TagList title="Standing">
            <Detail.Metadata.TagList.Item text={`#${model.rank}`} color={rankBadgeColor(model.rank)} />
            {percentile !== undefined ? (
              <Detail.Metadata.TagList.Item
                text={`Top ${percentile}%`}
                color={percentile <= 15 ? Color.Green : metricColor(model.metric)}
              />
            ) : null}
            {isFavorite ? <Detail.Metadata.TagList.Item text="Saved" icon={Icon.Star} color={Color.Yellow} /> : null}
            {isComparing ? (
              <Detail.Metadata.TagList.Item text="Comparing" icon={Icon.BarChart} color={Color.Blue} />
            ) : null}
          </Detail.Metadata.TagList>
          <Detail.Metadata.Separator />
          {hasPrice ? (
            <Detail.Metadata.Label
              title="Price (per 1M)"
              text={`${formatPrice(model.inputPrice)} in · ${formatPrice(model.outputPrice)} out`}
              icon={{ source: Icon.Coins, tintColor: Color.Green }}
            />
          ) : null}
          {showSpeed && model.speed !== null ? (
            <Detail.Metadata.Label
              title="Output Speed"
              text={METRICS.speed.format(model.speed)}
              icon={{ source: Icon.Bolt, tintColor: Color.Orange }}
            />
          ) : null}
          {model.latency !== null ? (
            <Detail.Metadata.Label
              title="Time to First Token"
              text={METRICS.latency.format(model.latency)}
              icon={{ source: Icon.Stopwatch, tintColor: Color.Magenta }}
            />
          ) : null}
          <Detail.Metadata.Separator />
          <Detail.Metadata.Label title="Index Version" text={`v${data.snapshot.indexVersion}`} />
          <Detail.Metadata.Label
            title="Updated"
            text={`${formatAge(data.snapshot.fetchedAt, now)} · ${formatRetrievedAt(data.snapshot.fetchedAt)}`}
          />
          <Detail.Metadata.Link title="Source" text="Artificial Analysis" target={modelUrl(model.slug)} />
        </Detail.Metadata>
      }
      actions={<ModelActions data={data} model={model} showDetails={false} />}
    />
  );
}

/** Compact visual inspector for the selected list row: mini telemetry banner plus grouped standings. */
export function ModelDetailPanel({
  model,
  standings,
  preferences,
}: {
  model: RankedModel;
  standings: StandingsTable;
  preferences: MetricPreferences;
}) {
  const appearance = environment.appearance;
  const shown = new Set(detailMetrics(preferences, model.metric));
  const configuration = configurationLabel(model.name);
  const activeTotal = standings[model.metric].total;
  const bannerUrl = useMemo(
    () => svgMarkdownUrl(modelMiniCardSvg(model, activeTotal, appearance, logoSvg(model.creator)), 405),
    [model, activeTotal, appearance],
  );
  return (
    <List.Item.Detail
      markdown={`![${familyName(model.name)}](${bannerUrl})`}
      metadata={
        <List.Item.Detail.Metadata>
          <List.Item.Detail.Metadata.Label title="Provider" text={model.creator} icon={providerIcon(model.creator)} />
          {configuration ? (
            <List.Item.Detail.Metadata.TagList title="Configuration">
              {splitModelName(model.name).qualifiers.map((q) => (
                <List.Item.Detail.Metadata.TagList.Item key={q} text={q} color={Color.SecondaryText} />
              ))}
            </List.Item.Detail.Metadata.TagList>
          ) : null}
          {METRIC_GROUPS.map((group) => {
            const metrics = group.metrics.filter((metric) => shown.has(metric));
            return metrics.length ? (
              <Fragment key={group.title}>
                <List.Item.Detail.Metadata.Separator />
                <List.Item.Detail.Metadata.Label title={group.title} />
                {standingsFor(model, standings, metrics).map((standing) => (
                  <List.Item.Detail.Metadata.Label
                    key={standing.metric}
                    title={METRICS[standing.metric].title}
                    text={{
                      value: formatStanding(standing),
                      color: standing.metric === model.metric ? metricColor(standing.metric) : undefined,
                    }}
                  />
                ))}
              </Fragment>
            ) : null;
          })}
        </List.Item.Detail.Metadata>
      }
    />
  );
}
