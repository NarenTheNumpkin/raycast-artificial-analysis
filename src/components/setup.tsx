import { Action, ActionPanel, Color, Icon, List, openExtensionPreferences } from "@raycast/api";
import { API_KEY_URL } from "../lib/api";

export function Setup() {
  return (
    <List navigationTitle="AI Model Rankings" searchBarPlaceholder="Set up Artificial Analysis">
      <List.EmptyView
        icon={{ source: Icon.Key, tintColor: Color.Yellow }}
        title="Connect Artificial Analysis"
        description="Add a free API key to load live intelligence, coding, speed, latency, and pricing leaderboards. Press ↵ to open preferences or ⌘↵ to create a key."
        actions={
          <ActionPanel>
            <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
            <Action.OpenInBrowser title="Get a Free API Key" url={API_KEY_URL} />
          </ActionPanel>
        }
      />
    </List>
  );
}
