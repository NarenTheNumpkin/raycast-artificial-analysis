import { Color, Icon, List } from "@raycast/api";
import { useMemo, useState } from "react";
import { useCachedFlag } from "../hooks/use-cached-flag";
import {
  updatedText,
  useBrowseControls,
  useNow,
  useRankingsData,
  type BrowseControls,
  type RankingsData,
} from "../hooks/use-rankings";
import { configurationLabel, distinctModelRankings, familyName } from "../lib/families";
import { browseEntries } from "../lib/filters";
import { formatPrice } from "../lib/format";
import { providerIcon } from "../lib/images";
import { isPriceMetric, METRIC_GROUPS, METRICS, type MetricKey } from "../lib/metrics";
import { rankModels, type RankedModel } from "../lib/models";
import { buildStandings } from "../lib/standings";
import { metricColor, metricIcon } from "./leaderboards";
import { unavailableState, type EmptyState } from "./load-states";
import { ModelActions } from "./model-actions";
import { ModelDetailPanel } from "./model-details";
import { Setup } from "./setup";

const PRICE_METRICS: MetricKey[] = ["inputPrice", "outputPrice"];

function rankTagColor(rank: number): Color {
  switch (rank) {
    case 1:
      return Color.Yellow;
    case 2:
      return Color.PrimaryText;
    case 3:
      return Color.Orange;
    default:
      return Color.SecondaryText;
  }
}

/** High-signal secondary context tailored to the active leaderboard metric. */
function secondaryContext(model: RankedModel, metric: MetricKey): { text: string; tooltip: string } | undefined {
  if (metric === "intelligence" || metric === "coding") {
    const parts: string[] = [];
    const tips: string[] = [];
    if (model.speed !== null) {
      parts.push(`${Math.round(model.speed)} t/s`);
      tips.push(`Speed: ${METRICS.speed.format(model.speed)}`);
    }
    if (model.inputPrice !== null) {
      const short =
        model.inputPrice === 0
          ? "$0"
          : model.inputPrice >= 1
            ? `$${Number(model.inputPrice.toFixed(2))}`
            : formatPrice(model.inputPrice);
      parts.push(`${short}/M`);
      tips.push(`Input price: ${formatPrice(model.inputPrice)} per 1M tokens`);
    }
    return parts.length ? { text: parts.join(" · "), tooltip: tips.join(" · ") } : undefined;
  }
  if (model.intelligence !== null) {
    const score = METRICS.intelligence.format(model.intelligence);
    return { text: `IQ ${score}`, tooltip: `Intelligence Index: ${score}` };
  }
  return undefined;
}

export function RankingsList({
  initialMetric = "intelligence",
  pricing = false,
  initialFavoritesOnly = false,
  initialProviderId,
}: {
  initialMetric?: MetricKey;
  pricing?: boolean;
  initialFavoritesOnly?: boolean;
  initialProviderId?: string;
}) {
  const data = useRankingsData();
  const now = useNow();
  const [search, setSearch] = useState("");
  const [metric, setMetric] = useState(initialMetric);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showingPanel, setShowingPanel] = useCachedFlag("show-details-panel", false);
  const controls = useBrowseControls(data.snapshot, {
    providerId: initialProviderId,
    favoritesOnly: initialFavoritesOnly,
  });
  const ranked = useMemo(
    () =>
      controls.distinctOnly
        ? distinctModelRankings(data.snapshot?.models ?? [], metric)
        : rankModels(data.snapshot?.models ?? [], metric),
    [data.snapshot, metric, controls.distinctOnly],
  );
  const standings = useMemo(() => buildStandings(data.snapshot?.models ?? []), [data.snapshot]);
  const rows = useMemo(
    () =>
      browseEntries(
        ranked,
        search,
        { providerId: controls.providerId, favoritesOnly: controls.favoritesOnly },
        data.favorites.ids,
      ).map((model) => ({ model, family: familyName(model.name), configuration: configurationLabel(model.name) })),
    [ranked, search, controls.providerId, controls.favoritesOnly, data.favorites.ids],
  );
  if (data.needsApiKey) return <Setup />;
  const definition = METRICS[metric];
  const scoreColor = metricColor(metric);
  const selected = rows.find(({ model }) => model.id === selectedId)?.model ?? rows[0]?.model;
  const empty = emptyState(data, controls, search, definition.title);

  return (
    <List
      onSelectionChange={setSelectedId}
      navigationTitle={controls.favoritesOnly ? "Favorite Models" : definition.commandTitle}
      searchBarPlaceholder="Search models or providers…"
      filtering={false}
      searchText={search}
      onSearchTextChange={setSearch}
      isLoading={data.isLoading}
      isShowingDetail={showingPanel && rows.length > 0}
      searchBarAccessory={
        <List.Dropdown tooltip="Rank By" value={metric} onChange={(value) => setMetric(value as MetricKey)}>
          {pricing
            ? PRICE_METRICS.map((key) => (
                <List.Dropdown.Item key={key} title={METRICS[key].title} value={key} icon={metricIcon(key)} />
              ))
            : METRIC_GROUPS.map((group) => (
                <List.Dropdown.Section key={group.title} title={group.title}>
                  {group.metrics.map((key) => (
                    <List.Dropdown.Item key={key} title={METRICS[key].title} value={key} icon={metricIcon(key)} />
                  ))}
                </List.Dropdown.Section>
              ))}
        </List.Dropdown>
      }
    >
      <List.EmptyView title={empty.title} description={empty.description} icon={empty.icon} actions={empty.actions} />
      {data.snapshot ? (
        <List.Section
          title={sectionTitle(controls, metric)}
          subtitle={`${countText(rows.length, ranked.length)} · ${updatedText(data, now)}`}
        >
          {rows.map(({ model, family, configuration }) => {
            const isSelected = model.id === selected?.id;
            const favorite = data.favorites.ids.has(model.id);
            const accessories: List.Item.Accessory[] = [];
            if (favorite) {
              accessories.push({ icon: { source: Icon.Star, tintColor: Color.Yellow }, tooltip: "Favorite" });
            }
            if (data.comparison.ids.has(model.id)) {
              accessories.push({ icon: { source: Icon.BarChart, tintColor: Color.Blue }, tooltip: "In comparison" });
            }
            if (!showingPanel) {
              const context = secondaryContext(model, metric);
              if (context) {
                accessories.push({
                  text: { value: context.text, color: Color.SecondaryText },
                  tooltip: context.tooltip,
                });
              }
              accessories.push({
                tag: { value: definition.format(model.value), color: scoreColor },
                tooltip: `${definition.title} · ${definition.unit}`,
              });
            }
            accessories.push({
              tag: { value: `#${model.rank}`, color: rankTagColor(model.rank) },
              tooltip: `Rank #${model.rank} of ${ranked.length}`,
            });
            return (
              <List.Item
                key={model.id}
                id={model.id}
                icon={{ value: providerIcon(model.creator), tooltip: model.creator }}
                title={{ value: family, tooltip: model.name }}
                subtitle={configuration || model.creator}
                accessories={accessories}
                detail={
                  showingPanel && isSelected ? (
                    <ModelDetailPanel model={model} standings={standings} preferences={data.preferences} />
                  ) : undefined
                }
                actions={
                  isSelected ? (
                    <ModelActions
                      data={data}
                      model={model}
                      controls={controls}
                      panel={{ visible: showingPanel, toggle: () => setShowingPanel(!showingPanel) }}
                    />
                  ) : undefined
                }
              />
            );
          })}
        </List.Section>
      ) : null}
    </List>
  );
}

function sectionTitle(controls: BrowseControls, metric: MetricKey): string {
  const provider = controls.creators.find((creator) => creator.id === controls.providerId);
  const metricTitle = `${METRICS[metric].title}${isPriceMetric(metric) ? " per 1M Tokens" : ""}`;
  return [
    controls.favoritesOnly ? "Favorites" : undefined,
    metricTitle,
    controls.distinctOnly ? "Distinct Models" : undefined,
    provider?.name,
  ]
    .filter(Boolean)
    .join(" · ");
}

function countText(shown: number, total: number): string {
  const noun = total === 1 ? "model" : "models";
  return shown === total ? `${total} ${noun}` : `${shown} of ${total} ${noun}`;
}

function emptyState(data: RankingsData, controls: BrowseControls, search: string, metricTitle: string): EmptyState {
  if (!data.snapshot) return unavailableState(data);
  const actions = <ModelActions data={data} controls={controls} />;
  if (controls.favoritesOnly && data.favorites.ids.size === 0) {
    return {
      title: "No Favorites Yet",
      description: "Choose Show All Models, then press ⌘. on a model to add it here.",
      icon: { source: Icon.Star, tintColor: Color.Yellow },
      actions,
    };
  }
  if (search.trim()) {
    return {
      title: "No Matching Models",
      description: "Try another model or provider name, or clear your filters.",
      icon: { source: Icon.MagnifyingGlass, tintColor: Color.SecondaryText },
      actions,
    };
  }
  return {
    title: "No Models to Show",
    description: `No models in this view have a published ${metricTitle} measurement.`,
    icon: { source: Icon.MagnifyingGlass, tintColor: Color.SecondaryText },
    actions,
  };
}
