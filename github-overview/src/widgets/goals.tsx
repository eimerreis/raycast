import { Action, ActionPanel, Color, Icon, Widget } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { GetOpenGoals, GetViewer, Goal, GoalsSearchQuery } from "../lib/github";

const maxItems = 12;
const maxStatusLength = 40;
const dayMs = 24 * 60 * 60 * 1000;

const LoadGoals = async () => {
  const { login } = await GetViewer();
  return { login, goals: await GetOpenGoals(login) };
};

/** Green when touched this week, orange this month, grey when older. */
const FreshnessColor = (updatedAt: string) => {
  const age = Date.now() - Date.parse(updatedAt);
  if (age < 7 * dayMs) return Color.Green;
  if (age < 30 * dayMs) return Color.Orange;
  return Color.SecondaryText;
};

const Truncate = (text: string, length: number) => (text.length > length ? `${text.slice(0, length - 1)}…` : text);

const GoalItem = ({ goal }: { goal: Goal }) => (
  <Widget.List.Item
    id={String(goal.id)}
    title={goal.title}
    subtitle={goal.repository}
    icon={{ value: { source: Icon.Circle, tintColor: FreshnessColor(goal.updatedAt) }, tooltip: "Last updated" }}
    accessories={goal.status ? [{ text: Truncate(goal.status, maxStatusLength), tooltip: goal.status }] : []}
    actions={
      <ActionPanel>
        <Action.OpenInBrowser title="Open Goal" url={goal.url} />
        <Action.CopyToClipboard title="Copy URL" content={goal.url} />
      </ActionPanel>
    }
  />
);

export default function Goals() {
  const { data, isLoading, error } = usePromise(LoadGoals, [], { onError: () => {} });
  const searchUrl = data
    ? `https://github.com/issues?q=${encodeURIComponent(`${GoalsSearchQuery(data.login)} is:issue sort:updated-desc`)}`
    : "https://github.com/issues";

  return (
    <Widget.List
      isLoading={isLoading && !error}
      layout={Widget.List.Layout.Rows}
      actions={
        <ActionPanel>
          <Action.OpenInBrowser title="Open All Goals" url={searchUrl} />
        </ActionPanel>
      }
    >
      {!error && data?.goals.slice(0, maxItems).map((goal) => <GoalItem key={goal.id} goal={goal} />)}
      <Widget.EmptyState
        title={error ? "Could not load goals" : "No open goals"}
        subtitle={error ? error.message : "Label an issue `goal` to see it here."}
      />
    </Widget.List>
  );
}
