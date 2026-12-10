import { Action, ActionPanel, Icon, LaunchType, Widget, launchCommand } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { GetFetchArgs } from "../lib/azure/get-fetch-args";
import { GetResourceUrl } from "../lib/azure/portal";
import { GetDeadLetteredEntities } from "../lib/azure/service-bus";

const ShowDeadLettersAction = () => (
  <Action
    title="Show Dead Letters"
    icon={Icon.Envelope}
    onAction={() => launchCommand({ name: "service-bus-dead-letters", type: LaunchType.UserInitiated })}
  />
);

const LoadDeadLetters = async () => {
  const { credential, subscriptionId, subscriptionName } = await GetFetchArgs();
  return { subscriptionName, entities: await GetDeadLetteredEntities(credential, subscriptionId) };
};

export default function DeadLetters() {
  // Widgets cannot show toasts during a run; failures go to the empty state instead.
  const { data, error, isLoading } = usePromise(LoadDeadLetters, [], { onError: () => {} });

  return (
    <Widget.Stats
      isLoading={isLoading}
      actions={
        <ActionPanel>
          <ShowDeadLettersAction />
        </ActionPanel>
      }
    >
      {data?.entities.map((entity) => (
        <Widget.Stats.Item
          key={entity.id}
          id={entity.id}
          title={entity.path}
          value={entity.deadLetterCount.toLocaleString("en-US")}
          tooltip={`${entity.namespace}/${entity.path}`}
          actions={
            <ActionPanel>
              <ShowDeadLettersAction />
              <Action.OpenInBrowser title="Open in Portal" url={GetResourceUrl(entity.id)} />
            </ActionPanel>
          }
        />
      ))}
      {error ? (
        <Widget.EmptyState title="Could not load dead letters" subtitle={error.message} />
      ) : (
        <Widget.EmptyState title="No dead letters" subtitle={data?.subscriptionName} />
      )}
    </Widget.Stats>
  );
}
