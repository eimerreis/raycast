import { Action, ActionPanel, Color, Icon, LaunchType, Widget, launchCommand } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import type { AppInsightsLaunchContext } from "../app-insights-logs";
import { GetExceptionSeries } from "../lib/azure/app-insights";
import { GetFetchArgs } from "../lib/azure/get-fetch-args";
import { GetResourceUrl } from "../lib/azure/portal";

const ShowLogsAction = ({ appId }: { appId?: string }) => (
  <Action
    title={appId ? "Show Exceptions" : "Show App Insights Logs"}
    icon={Icon.Bug}
    onAction={() =>
      launchCommand({
        name: "app-insights-logs",
        type: LaunchType.UserInitiated,
        context: { appId } satisfies AppInsightsLaunchContext,
      })
    }
  />
);

const LoadExceptions = async () => {
  const { credential, subscriptionId, subscriptionName } = await GetFetchArgs();
  return { subscriptionName, series: await GetExceptionSeries(credential, subscriptionId) };
};

export default function Exceptions() {
  // Widgets cannot show toasts during a run; failures go to the empty state instead.
  const { data, error, isLoading } = usePromise(LoadExceptions, [], { onError: () => {} });

  return (
    <Widget.Charts
      isLoading={isLoading}
      actions={
        <ActionPanel>
          <ShowLogsAction />
        </ActionPanel>
      }
    >
      {data?.series.map(({ app, counts, total }) => (
        <Widget.Charts.Item
          key={app.id}
          id={app.id}
          title={app.name}
          points={counts}
          min={0}
          // Red while exceptions keep coming in: the latest hour has some.
          color={counts[counts.length - 1] > 0 ? Color.Red : undefined}
          accessories={[{ text: total.toLocaleString("en-US"), tooltip: "Exceptions in the last 24 hours" }]}
          actions={
            <ActionPanel>
              <ShowLogsAction appId={app.id} />
              <Action.OpenInBrowser title="Open in Portal" url={GetResourceUrl(app.id)} />
            </ActionPanel>
          }
        />
      ))}
      {error ? (
        <Widget.EmptyState title="Could not load exceptions" subtitle={error.message} />
      ) : (
        <Widget.EmptyState title="No exceptions in 24h" subtitle={data?.subscriptionName} />
      )}
    </Widget.Charts>
  );
}
