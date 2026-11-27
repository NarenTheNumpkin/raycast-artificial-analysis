import { Action, ActionPanel, environment, Grid, Icon, useNavigation } from "@raycast/api";
import { useMemo, useState } from "react";
import { updatedText, useBrowseControls, useNow, useRankingsData } from "../hooks/use-rankings";
import { browseCardSvg, modelCardSvg } from "../lib/cards";
import { distinctModelRankings } from "../lib/families";
import { ALL_PROVIDERS, browseEntries } from "../lib/filters";
import { logoSvg, providerIcon, svgImage } from "../lib/images";
import { METRICS } from "../lib/metrics";
import { CompareModels } from "./compare-models";
import { unavailableState, type EmptyState } from "./load-states";
import { GeneralActions, ModelActions } from "./model-actions";
import { RankingsList } from "./rankings-list";
import { Setup } from "./setup";

export function Dashboard() {
  const data = useRankingsData();
  const { push } = useNavigation();
  const now = useNow();
  const [search, setSearch] = useState("");
  const controls = useBrowseControls(data.snapshot);
  const { providerId } = controls;
  const appearance = environment.appearance;
  const provider = controls.creators.find((creator) => creator.id === providerId);
  // Rank across every provider first, so filtered cards keep their global ranks.
  const families = useMemo(() => distinctModelRankings(data.snapshot?.models ?? []), [data.snapshot]);
  const leaderValue = families[0]?.value ?? 100;
  const top = useMemo(
    () => browseEntries(families, search, { providerId, favoritesOnly: false }, data.favorites.ids).slice(0, 5),
    [families, search, providerId, data.favorites.ids],
  );
  const models = useMemo(
    () =>
      (data.snapshot?.models ?? []).filter((model) => providerId === ALL_PROVIDERS || model.creatorId === providerId),
    [data.snapshot, providerId],
  );
  const cards = useMemo(
    () =>
      top.map((model) => ({
        model,
        image: svgImage(
          modelCardSvg(model, appearance, logoSvg(model.creator), {
            value: METRICS.intelligence.format(model.value),
            leaderValue,
            favorite: data.favorites.ids.has(model.id),
          }),
        ),
      })),
    [top, appearance, leaderValue, data.favorites.ids],
  );
  const compareTopThree = async () => {
    const topIds = top.slice(0, 3).map((model) => model.id);
    if (topIds.length >= 2) {
      await data.comparison.setModels(topIds);
      push(<CompareModels />);
    }
  };

  if (data.needsApiKey) return <Setup />;
  const emptyState: EmptyState = data.snapshot
    ? {
        title: "No Matching Models",
        description: "Try another model or provider name.",
        icon: Icon.MagnifyingGlass,
        actions: <ModelActions data={data} />,
      }
    : unavailableState(data);

  return (
    <Grid
      columns={3}
      aspectRatio="16/9"
      inset={Grid.Inset.Zero}
      navigationTitle="AI Model Rankings"
      searchBarPlaceholder="Search top models or providers…"
      filtering={false}
      searchText={search}
      onSearchTextChange={setSearch}
      isLoading={data.isLoading}
      searchBarAccessory={
        <Grid.Dropdown tooltip="Filter by Provider" value={providerId} onChange={controls.setProviderId}>
          <Grid.Dropdown.Item title="All Providers" value={ALL_PROVIDERS} icon={Icon.Globe} />
          <Grid.Dropdown.Section title="Providers">
            {controls.creators.map((creator) => (
              <Grid.Dropdown.Item
                key={creator.id}
                title={creator.name}
                value={creator.id}
                icon={providerIcon(creator.name)}
              />
            ))}
          </Grid.Dropdown.Section>
        </Grid.Dropdown>
      }
    >
      <Grid.EmptyView
        title={emptyState.title}
        description={emptyState.description}
        icon={emptyState.icon}
        actions={emptyState.actions}
      />
      {data.snapshot && cards.length ? (
        <Grid.Section
          title={provider ? `Top ${provider.name} Models` : "Top Frontier Models"}
          subtitle={`${METRICS.intelligence.title} v${data.snapshot.indexVersion} · ${updatedText(data, now)}`}
        >
          {cards.map(({ model, image }) => (
            <Grid.Item
              key={model.id}
              id={model.id}
              content={{
                value: image,
                tooltip: `#${model.rank} ${model.name}\n${model.creator} · ${METRICS.intelligence.title} ${METRICS.intelligence.format(model.value)}`,
              }}
              actions={<ModelActions data={data} model={model} />}
            />
          ))}
          <Grid.Item
            id="browse-all"
            content={{
              value: svgImage(browseCardSvg(models.length, appearance, data.snapshot.indexVersion)),
              tooltip: provider
                ? `Browse all ${models.length} ${provider.name} models`
                : `Browse all ${models.length} evaluated models`,
            }}
            actions={
              <ActionPanel>
                <Action.Push
                  title="Browse All Models"
                  icon={Icon.List}
                  target={<RankingsList initialProviderId={provider?.id} />}
                />
                {top.length >= 2 ? (
                  <Action
                    title="Compare Top 3 Models"
                    icon={Icon.BarChart}
                    shortcut={{ modifiers: ["cmd", "shift"], key: "v" }}
                    onAction={compareTopThree}
                  />
                ) : null}
                <GeneralActions data={data} />
              </ActionPanel>
            }
          />
        </Grid.Section>
      ) : null}
    </Grid>
  );
}
