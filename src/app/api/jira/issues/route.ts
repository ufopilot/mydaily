import { NextRequest, NextResponse } from "next/server";

type JiraIssue = {
  key: string;
  fields: {
    summary: string;
    status: { name: string };
    assignee?: { displayName?: string } | null;
    priority?: { name?: string } | null;
    issuetype?: { name?: string };
  };
};

type JiraSearchPage = {
  issues: JiraIssue[];
  isLast?: boolean;
  nextPageToken?: string;
};

type JiraSettings = {
  baseUrl: URL;
  email: string;
  apiToken: string;
};

function parseJiraSettings(value: unknown): JiraSettings | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.baseUrl !== "string"
    || typeof record.email !== "string"
    || typeof record.apiToken !== "string"
    || !record.baseUrl
    || !record.email
    || !record.apiToken
    || record.apiToken.length > 4096
  ) {
    return null;
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(record.baseUrl);
  } catch {
    return null;
  }

  if (
    baseUrl.protocol !== "https:"
    || baseUrl.username
    || baseUrl.password
    || !baseUrl.hostname.endsWith(".atlassian.net")
    || baseUrl.pathname !== "/"
    || baseUrl.search
    || baseUrl.hash
  ) {
    return null;
  }

  return {
    baseUrl,
    email: record.email.trim(),
    apiToken: record.apiToken,
  };
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const requestHost = request.headers.get("x-forwarded-host")
    ?? request.headers.get("host");
  let validOrigin = false;
  if (origin && requestHost) {
    try {
      const parsedOrigin = new URL(origin);
      const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
      const requestProtocol = forwardedProtocol
        ? `${forwardedProtocol}:`
        : request.nextUrl.protocol;
      validOrigin = parsedOrigin.host === requestHost
        && parsedOrigin.protocol === requestProtocol;
    } catch {
      validOrigin = false;
    }
  }
  if (!validOrigin) {
    return NextResponse.json(
      { error: "Ungültige Anfrage." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Jira-Einstellungen konnten nicht gelesen werden." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const settings = parseJiraSettings(payload);
  if (!settings || !settings.email) {
    return NextResponse.json(
      { error: "Bitte eine gültige Jira-Cloud-URL, E-Mail und ein API-Token eintragen." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const authorization = Buffer.from(`${settings.email}:${settings.apiToken}`).toString("base64");
  const issues: JiraIssue[] = [];
  const seenTokens = new Set<string>();
  let nextPageToken: string | undefined;

  while (true) {
    const url = new URL("/rest/api/3/search/jql", settings.baseUrl);
    url.searchParams.set("jql", "resolution IS EMPTY ORDER BY updated DESC");
    url.searchParams.set("maxResults", "100");
    url.searchParams.set("fields", "summary,status,assignee,priority,issuetype");
    if (nextPageToken) url.searchParams.set("nextPageToken", nextPageToken);

    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          Accept: "application/json",
          Authorization: `Basic ${authorization}`,
        },
        cache: "no-store",
      });
    } catch {
      return NextResponse.json(
        { error: "Jira ist nicht erreichbar. Prüfe Verbindung und Jira-URL." },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (!response.ok) {
      console.error("Jira issue search failed:", response.status);
      const message = response.status === 401 || response.status === 403
        ? "Jira-Anmeldung oder Berechtigung prüfen."
        : "Jira-Tickets konnten nicht geladen werden.";
      return NextResponse.json(
        { error: message },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    const page = await response.json() as JiraSearchPage;
    issues.push(...page.issues);
    if (page.isLast || !page.nextPageToken) break;
    if (seenTokens.has(page.nextPageToken)) {
      throw new Error("Jira returned a repeated pagination token.");
    }
    seenTokens.add(page.nextPageToken);
    nextPageToken = page.nextPageToken;
  }

  return NextResponse.json(
    {
      issues: issues.map((issue) => ({
        key: issue.key,
        summary: issue.fields.summary,
        status: issue.fields.status?.name ?? "Unbekannt",
        assignee: issue.fields.assignee?.displayName ?? null,
        priority: issue.fields.priority?.name ?? null,
        issueType: issue.fields.issuetype?.name ?? null,
        url: new URL(`/browse/${encodeURIComponent(issue.key)}`, settings.baseUrl).toString(),
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
