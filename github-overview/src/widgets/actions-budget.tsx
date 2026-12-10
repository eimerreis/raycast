import { Action, ActionPanel, Color, Widget } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { GetActionsUsage, GetIncludedActionsBudget, GetViewer } from "../lib/github";

const billingUrl = "https://github.com/settings/billing/usage";

const Usd = (value: number) => `$${value.toFixed(2)}`;

const LoadUsage = async () => {
  const now = new Date();
  const { login } = await GetViewer();
  // GitHub bills by UTC calendar month.
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const usage = await GetActionsUsage(login, year, month);
  const day = now.getUTCDate();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { usage, day, daysInMonth };
};

export default function ActionsBudget() {
  const { data, isLoading, error } = usePromise(LoadUsage, [], { onError: () => {} });
  const budget = GetIncludedActionsBudget();

  const actions = (
    <ActionPanel>
      <Action.OpenInBrowser title="Open Billing Usage" url={billingUrl} />
    </ActionPanel>
  );

  if (error || !data) {
    return (
      <Widget.Gauges isLoading={isLoading && !error} actions={actions}>
        <Widget.EmptyState title={error ? "Could not load Actions usage" : "No usage yet"} subtitle={error?.message} />
      </Widget.Gauges>
    );
  }

  const { usage, day, daysInMonth } = data;
  const elapsed = day / daysInMonth;
  const projected = usage.grossAmount / elapsed;
  const overage = projected - budget;
  const isOver = projected > budget;

  return (
    <Widget.Gauges isLoading={false} actions={actions}>
      <Widget.Gauges.Item
        id="used"
        title="Used"
        fraction={Math.min(usage.grossAmount / budget, 1)}
        value={Usd(usage.grossAmount)}
        subtitle={`of ${Usd(budget)}`}
        color={usage.grossAmount > budget ? Color.Red : Color.Blue}
        tooltip={`${Math.round(usage.minutes).toLocaleString("en-US")} minutes, ${Usd(usage.netAmount)} billed`}
      />
      <Widget.Gauges.Item
        id="month"
        title="Month"
        fraction={elapsed}
        value={`${day}/${daysInMonth}`}
        subtitle="days"
        color={Color.SecondaryText}
      />
      <Widget.Gauges.Item
        id="projected"
        title="Projected"
        fraction={Math.min(projected / budget, 1)}
        value={Usd(projected)}
        subtitle={isOver ? `+${Usd(overage)}` : "within budget"}
        color={isOver ? Color.Red : Color.Green}
        tooltip="Month-end spend at the current daily rate"
      />
    </Widget.Gauges>
  );
}
