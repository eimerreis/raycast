import { getPreferenceValues } from "@raycast/api";

const apiUrl = "https://api.github.com";

type Preferences = {
  personalAccessToken: string;
  includedActionsBudget?: string;
};

export class GitHubError extends Error {
  name = "GitHubError";
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

const GitHubRequest = async <T>(path: string, hint?: string): Promise<T> => {
  const { personalAccessToken } = getPreferenceValues<Preferences>();
  const response = await fetch(`${apiUrl}${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${personalAccessToken}`,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (response.ok) {
    return (await response.json()) as T;
  }
  if (response.status === 401) {
    throw new GitHubError("The personal access token is invalid or expired.", 401);
  }
  if ((response.status === 403 || response.status === 404) && hint) {
    throw new GitHubError(hint, response.status);
  }
  const body = (await response.json().catch(() => undefined)) as { message?: string } | undefined;
  throw new GitHubError(body?.message ?? `GitHub returned ${response.status}`, response.status);
};

/** The included Actions budget in USD from the preferences; 18 (GitHub Pro) when empty or invalid. */
export const GetIncludedActionsBudget = () => {
  const value = Number.parseFloat(getPreferenceValues<Preferences>().includedActionsBudget ?? "");
  return Number.isFinite(value) && value > 0 ? value : 18;
};

export const GetViewer = () => GitHubRequest<{ login: string }>("/user");

export type Goal = {
  id: number;
  repository: string;
  number: number;
  title: string;
  url: string;
  updatedAt: string;
  /** First line of the issue's `## Status` section. */
  status?: string;
};

type SearchIssue = {
  id: number;
  number: number;
  title: string;
  html_url: string;
  updated_at: string;
  repository_url: string;
  body?: string | null;
};

/**
 * One line from the `## Status` section: the `Next:` line when there is one, else the first line.
 * List markers, emphasis and a leading `YYYY-MM-DD:` date are dropped; the card shows freshness itself.
 */
export const ParseStatusLine = (body?: string | null) => {
  if (!body) return undefined;
  const lines = body.split(/\r?\n/);
  const start = lines.findIndex((line) => /^##\s+status\s*$/i.test(line.trim()));
  if (start < 0) return undefined;
  const end = lines.findIndex((line, index) => index > start && /^#{1,2}\s/.test(line.trim()));
  const texts = lines
    .slice(start + 1, end < 0 ? undefined : end)
    .map((line) =>
      line
        .trim()
        .replace(/^([-*+]|\d+\.)\s+/, "")
        .replace(/\*\*|__/g, "")
        .replace(/^\d{4}-\d{2}-\d{2}:\s*/, ""),
    )
    .filter(Boolean);
  return texts.find((text) => /^next:/i.test(text)) ?? texts[0];
};

export const GoalsSearchQuery = (login: string) => `user:${login} label:goal state:open`;

export const GetOpenGoals = async (login: string): Promise<Goal[]> => {
  const query = new URLSearchParams({
    q: `${GoalsSearchQuery(login)} is:issue`,
    sort: "updated",
    order: "desc",
    per_page: "50",
  });
  const { items } = await GitHubRequest<{ items: SearchIssue[] }>(
    `/search/issues?${query}`,
    "The token cannot search issues. It needs the `repo` scope or Issues (read) permission.",
  );
  return items.map((item) => ({
    id: item.id,
    repository: item.repository_url.split("/").pop() ?? "",
    number: item.number,
    title: item.title,
    url: item.html_url,
    updatedAt: item.updated_at,
    status: ParseStatusLine(item.body),
  }));
};

type UsageItem = {
  product?: string;
  sku?: string;
  unitType?: string;
  quantity?: number;
  grossAmount?: number;
  netAmount?: number;
};

export type ActionsUsage = {
  minutes: number;
  /** Cost before the included budget is applied, in USD. */
  grossAmount: number;
  /** Billed cost after the included budget, in USD. */
  netAmount: number;
};

export const GetActionsUsage = async (login: string, year: number, month: number): Promise<ActionsUsage> => {
  const query = new URLSearchParams({ year: String(year), month: String(month) });
  const { usageItems = [] } = await GitHubRequest<{ usageItems?: UsageItem[] }>(
    `/users/${encodeURIComponent(login)}/settings/billing/usage?${query}`,
    "Token needs the `user` scope (classic) or Plan (read) permission (fine-grained) for billing.",
  );
  return usageItems
    .filter((item) => item.product?.toLowerCase() === "actions" && item.unitType?.toLowerCase() === "minutes")
    .reduce<ActionsUsage>(
      (sum, item) => ({
        minutes: sum.minutes + (item.quantity ?? 0),
        grossAmount: sum.grossAmount + (item.grossAmount ?? 0),
        netAmount: sum.netAmount + (item.netAmount ?? 0),
      }),
      { minutes: 0, grossAmount: 0, netAmount: 0 },
    );
};
