"use client";

import {
  InteractionRequiredAuthError,
  PublicClientApplication,
  type AccountInfo,
} from "@azure/msal-browser";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { usePersistentState } from "./use-persistent-state";
import type { IntegrationSettings } from "./integration-settings";

type Todo = {
  id: number;
  title: string;
  done: boolean;
};

const initialWorkTodos: Todo[] = [];
const microsoftScopes = ["Calendars.ReadBasic"];

type JiraIssue = {
  key: string;
  summary: string;
  status: string;
  assignee: string | null;
  priority: string | null;
  issueType: string | null;
  url: string;
};

type CalendarEvent = {
  id: string;
  subject?: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  location?: { displayName?: string };
  isAllDay?: boolean;
  webLink?: string;
};

type LoadState<T> = {
  status: "loading" | "ready" | "error" | "idle";
  data: T;
  error?: string;
};

type MsAuthState = {
  status: "loading" | "ready" | "error";
  client: PublicClientApplication | null;
  account: AccountInfo | null;
  error?: string;
};

async function getJiraIssues(
  settings: Pick<IntegrationSettings, "jiraBaseUrl" | "jiraEmail" | "jiraApiToken">,
): Promise<JiraIssue[]> {
  const response = await fetch("/api/jira/issues", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      baseUrl: settings.jiraBaseUrl,
      email: settings.jiraEmail,
      apiToken: settings.jiraApiToken,
    }),
    cache: "no-store",
  });
  const payload = await response.json() as { issues?: JiraIssue[]; error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? "Jira-Tickets konnten nicht geladen werden.");
  }
  return payload.issues ?? [];
}

async function getCalendarEvents(
  client: PublicClientApplication,
  account: AccountInfo,
): Promise<CalendarEvent[]> {
  let tokenResult;
  try {
    tokenResult = await client.acquireTokenSilent({ account, scopes: microsoftScopes });
  } catch (error) {
    if (error instanceof InteractionRequiredAuthError) {
      throw new Error("Microsoft-Anmeldung abgelaufen. Bitte Outlook erneut verbinden.");
    }
    throw error;
  }
  if (!tokenResult?.accessToken) {
    throw new Error("Microsoft hat kein Zugriffstoken für den Kalender zurückgegeben.");
  }

  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin";
  const url = new URL("https://graph.microsoft.com/v1.0/me/calendarView");
  url.searchParams.set("startDateTime", start.toISOString());
  url.searchParams.set("endDateTime", end.toISOString());
  url.searchParams.set("$select", "id,subject,start,end,location,isAllDay,webLink");
  url.searchParams.set("$top", "100");

  const events: CalendarEvent[] = [];
  let nextUrl: string | undefined = url.toString();
  while (nextUrl) {
    const response = await fetch(nextUrl, {
      headers: {
        Authorization: `Bearer ${tokenResult.accessToken}`,
        Prefer: `outlook.timezone="${timezone}"`,
      },
      cache: "no-store",
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error("Kalenderzugriff fehlt. Prüfe die Entra-Berechtigung Calendars.ReadBasic.");
      }
      throw new Error(`Outlook-Termine konnten nicht geladen werden (HTTP ${response.status}).`);
    }

    const page = await response.json() as {
      value: CalendarEvent[];
      "@odata.nextLink"?: string;
    };
    events.push(...page.value);
    const nextLink = page["@odata.nextLink"];
    if (nextLink) {
      const parsedNextLink = new URL(nextLink);
      if (parsedNextLink.origin !== "https://graph.microsoft.com") {
        throw new Error("Microsoft Graph hat einen ungültigen Seitenlink zurückgegeben.");
      }
      nextUrl = parsedNextLink.toString();
    } else {
      nextUrl = undefined;
    }
  }

  return events;
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function eventTime(value: string): string {
  return value.slice(11, 16);
}

function makeDailySummary(
  date: string,
  jira: LoadState<JiraIssue[]>,
  calendar: LoadState<CalendarEvent[]>,
  todos: Todo[],
  jiraConfigured: boolean,
  outlookConfigured: boolean,
  outlookConnected: boolean,
): string {
  const lines = [`Daily-Meeting · ${date || "Heute"}`, ""];

  if (calendar.status === "ready") {
    lines.push(`Termine (${calendar.data.length})`);
    if (calendar.data.length === 0) lines.push("- Keine Termine im Kalender.");
    calendar.data.slice(0, 8).forEach((event) => {
      const time = event.isAllDay ? "Ganztägig" : eventTime(event.start.dateTime);
      lines.push(`- ${time} · ${event.subject || "Ohne Titel"}`);
    });
    if (calendar.data.length > 8) {
      lines.push(`- Weitere ${calendar.data.length - 8} Termine im Kalender.`);
    }
  } else if (!outlookConfigured) {
    lines.push("Termine: Microsoft 365 in den Einstellungen konfigurieren.");
  } else if (!outlookConnected) {
    lines.push("Termine: Outlook verbinden, um den Tageskalender zu laden.");
  } else {
    lines.push(`Termine: ${calendar.error ?? "Kalenderdaten werden geladen."}`);
  }

  lines.push("");
  if (jira.status === "ready") {
    lines.push(`Offene Jira-Tickets (${jira.data.length})`);
    if (jira.data.length === 0) lines.push("- Keine offenen Tickets.");
    jira.data.slice(0, 5).forEach((issue) => {
      lines.push(`- ${issue.key} · ${issue.summary} (${issue.status})`);
    });
    if (jira.data.length > 5) {
      lines.push(`- Weitere ${jira.data.length - 5} offene Tickets in der Jira-Liste.`);
    }
  } else if (!jiraConfigured) {
    lines.push("Jira-Tickets: Jira-Zugangsdaten in den Einstellungen konfigurieren.");
  } else {
    lines.push(`Jira-Tickets: ${jira.error ?? "Tickets werden geladen."}`);
  }

  const openTodos = todos.filter((todo) => !todo.done);
  lines.push("", `Eigene Arbeitstodos (${openTodos.length})`);
  if (openTodos.length === 0) {
    lines.push("- Keine offenen eigenen Arbeitstodos.");
  } else {
    openTodos.slice(0, 5).forEach((todo) => lines.push(`- ${todo.title}`));
    if (openTodos.length > 5) {
      lines.push(`- Weitere ${openTodos.length - 5} Todos im Aufgabenbereich.`);
    }
  }

  return lines.join("\n");
}

export function WorkdayPanel({
  today,
  settings,
  onOpenSettings,
}: {
  today: string;
  settings: IntegrationSettings;
  onOpenSettings: () => void;
}) {
  const [todos, setTodos] = usePersistentState("arbeitstag-todos", initialWorkTodos);
  const [newTodo, setNewTodo] = useState("");
  const [jira, setJira] = useState<LoadState<JiraIssue[]>>({
    status: "loading",
    data: [],
  });
  const [calendar, setCalendar] = useState<LoadState<CalendarEvent[]>>({
    status: "loading",
    data: [],
  });
  const [msAuth, setMsAuth] = useState<MsAuthState>({
    status: "loading",
    client: null,
    account: null,
  });
  const [copyMessage, setCopyMessage] = useState("");

  const { jiraBaseUrl, jiraEmail, jiraApiToken } = settings;
  const jiraConfigured = Boolean(jiraBaseUrl && jiraEmail && jiraApiToken);
  const outlookConfigured = Boolean(
    settings.microsoftClientId
    && settings.microsoftTenantId
    && settings.microsoftRedirectUri,
  );
  const msalClient = outlookConfigured ? msAuth.client : null;
  const outlookAccount = outlookConfigured ? msAuth.account : null;
  const outlookConnected = Boolean(outlookAccount);

  useEffect(() => {
    if (!outlookConfigured) return;
    let active = true;

    async function initializeMicrosoftAuth() {
      const client = new PublicClientApplication({
        auth: {
          clientId: settings.microsoftClientId,
          authority: `https://login.microsoftonline.com/${settings.microsoftTenantId}`,
          redirectUri: settings.microsoftRedirectUri,
        },
        cache: { cacheLocation: "localStorage" },
      });

      try {
        await client.initialize();
        const redirectResult = await client.handleRedirectPromise();
        const account = redirectResult?.account
          ?? client.getActiveAccount()
          ?? client.getAllAccounts()[0]
          ?? null;
        if (account) client.setActiveAccount(account);
        if (active) setMsAuth({ status: "ready", client, account });
      } catch {
        if (active) {
          setMsAuth({
            status: "error",
            client,
            account: null,
            error: "Microsoft-Anmeldung konnte nicht initialisiert werden.",
          });
        }
      }
    }

    void initializeMicrosoftAuth();
    return () => {
      active = false;
    };
  }, [
    outlookConfigured,
    settings.microsoftClientId,
    settings.microsoftTenantId,
    settings.microsoftRedirectUri,
  ]);

  useEffect(() => {
    let active = true;

    async function loadWorkdayData() {
      await Promise.resolve();
      const jiraRequest = jiraConfigured
        ? getJiraIssues({ jiraBaseUrl, jiraEmail, jiraApiToken })
        : Promise.resolve(null);
      const calendarRequest = msalClient && outlookAccount
        ? getCalendarEvents(msalClient, outlookAccount)
        : Promise.resolve(null);

      if (!jiraConfigured) setJira({ status: "idle", data: [] });
      if (!outlookConfigured) setCalendar({ status: "idle", data: [] });
      else if (!outlookAccount) setCalendar({ status: "idle", data: [] });

      const [jiraResult, calendarResult] = await Promise.allSettled([
        jiraRequest,
        calendarRequest,
      ]);
      if (!active) return;

      if (jiraResult.status === "fulfilled") {
        setJira(jiraResult.value === null
          ? { status: "idle", data: [] }
          : { status: "ready", data: jiraResult.value });
      } else {
        setJira({
          status: "error",
          data: [],
          error: errorMessage(jiraResult.reason, "Jira-Tickets konnten nicht geladen werden."),
        });
      }

      if (calendarResult.status === "fulfilled") {
        setCalendar(calendarResult.value === null
          ? { status: "idle", data: [] }
          : { status: "ready", data: calendarResult.value });
      } else {
        setCalendar({
          status: "error",
          data: [],
          error: errorMessage(calendarResult.reason, "Outlook-Termine konnten nicht geladen werden."),
        });
      }
    }

    void loadWorkdayData();
    return () => {
      active = false;
    };
  }, [
    jiraConfigured,
    outlookConfigured,
    msalClient,
    outlookAccount,
    jiraBaseUrl,
    jiraEmail,
    jiraApiToken,
  ]);

  const summary = useMemo(
    () => makeDailySummary(
      today,
      jira,
      calendar,
      todos,
      jiraConfigured,
      outlookConfigured,
      outlookConnected,
    ),
    [today, jira, calendar, todos, jiraConfigured, outlookConfigured, outlookConnected],
  );

  async function connectOutlook() {
    if (!msalClient) return;
    try {
      const request = {
        scopes: microsoftScopes,
        redirectUri: settings.microsoftRedirectUri,
      };
      if (outlookAccount) {
        await msalClient.acquireTokenRedirect({ ...request, account: outlookAccount });
      } else {
        await msalClient.loginRedirect(request);
      }
    } catch {
      setMsAuth((current) => ({
        ...current,
        status: "error",
        error: "Microsoft-Anmeldung konnte nicht gestartet werden.",
      }));
    }
  }

  async function disconnectOutlook() {
    if (!msalClient || !outlookAccount) return;
    await msalClient.logoutRedirect({
      account: outlookAccount,
      postLogoutRedirectUri: settings.microsoftRedirectUri,
    });
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary);
      setCopyMessage("Zusammenfassung kopiert.");
    } catch {
      setCopyMessage("Kopieren nicht möglich. Bitte den Text manuell markieren.");
    }
  }

  function addTodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newTodo.trim();
    if (!title) return;
    setTodos((current) => [
      ...current,
      { id: Date.now(), title, done: false },
    ]);
    setNewTodo("");
  }

  const openTodos = todos.filter((todo) => !todo.done).length;

  return (
    <section className="workday-section" id="workday" aria-labelledby="workday-title">
      <div className="workday-heading">
        <div>
          <p className="eyebrow">ALLES FÜR DEINEN ARBEITSTAG</p>
          <h2 id="workday-title">Dein Arbeitstag</h2>
          <p className="workday-subtitle">Offene Tickets, heutige Termine und deine eigenen Todos an einem Ort.</p>
        </div>
        <div className="workday-connect">
          <span className={`connection-pill${outlookConnected ? " connected" : ""}`}>
            <span className="connection-dot" />
            {!outlookConfigured
              ? "Outlook nicht eingerichtet"
              : msAuth.status === "loading"
                ? "Microsoft Login wird vorbereitet"
                : outlookConnected
                  ? "Microsoft 365 verbunden"
                  : "Microsoft 365 nicht verbunden"}
          </span>
          {!outlookConfigured && (
            <button type="button" className="connect-button" onClick={onOpenSettings}>
              Verbindungen einstellen
            </button>
          )}
          {outlookConfigured && (!outlookConnected || calendar.status === "error") && (
            <button
              type="button"
              className="connect-button"
              onClick={() => void connectOutlook()}
              disabled={!msalClient}
            >
              {outlookConnected ? "Erneut anmelden" : "Outlook verbinden"}
            </button>
          )}
          {outlookConnected && (
            <button type="button" className="disconnect-button" onClick={() => void disconnectOutlook()}>
              Trennen
            </button>
          )}
        </div>
      </div>

      {msAuth.error && <p className="integration-message error-message">{msAuth.error}</p>}

      <div className="meeting-summary">
        <div className="summary-copy">
          <div className="summary-title-row">
            <span className="summary-icon" aria-hidden="true">✳</span>
            <div>
              <p className="eyebrow">VORBEREITUNG FÜRS DAILY</p>
              <h3>Deine Zusammenfassung</h3>
            </div>
          </div>
          <p className="summary-hint">Aus den heutigen Terminen, offenen Jira-Tickets und eigenen Todos zusammengestellt.</p>
        </div>
        <div className="summary-action">
          <button type="button" className="copy-button" onClick={() => void copySummary()}>
            Zusammenfassung kopieren
          </button>
          {copyMessage && <span className="copy-message" role="status">{copyMessage}</span>}
        </div>
        <textarea className="summary-text" readOnly aria-label="Daily-Meeting-Zusammenfassung" value={summary} />
      </div>

      <div className="work-integrations-grid">
        <article className="panel integration-panel" aria-labelledby="jira-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">JIRA CLOUD</p>
              <h3 id="jira-title">Offene Tickets</h3>
            </div>
            {jira.status === "ready" && <span className="integration-count">{jira.data.length}</span>}
          </div>
          <p className="integration-description">Alle für deinen Jira-Account sichtbaren Tickets ohne Lösung.</p>
          {jira.status === "loading" && <p className="integration-message">Tickets werden geladen …</p>}
          {jira.status === "idle" && (
            <p className="integration-message">
              {jiraConfigured ? "Jira wird geladen." : "Jira-Zugangsdaten in den Einstellungen eintragen."}
            </p>
          )}
          {jira.status === "error" && (
            <p className="integration-message error-message">{jira.error}</p>
          )}
          {jira.status === "ready" && jira.data.length === 0 && (
            <p className="integration-message">Keine offenen Tickets gefunden.</p>
          )}
          {jira.status === "ready" && jira.data.length > 0 && (
            <div className="jira-list">
              {jira.data.map((issue) => (
                <a className="jira-row" href={issue.url} key={issue.key} target="_blank" rel="noreferrer">
                  <span className="jira-key">{issue.key}</span>
                  <span className="jira-main">
                    <strong>{issue.summary}</strong>
                    <span>{issue.status}{issue.assignee ? ` · ${issue.assignee}` : ""}</span>
                  </span>
                  {issue.priority && <span className="jira-priority">{issue.priority}</span>}
                </a>
              ))}
            </div>
          )}
        </article>

        <article className="panel integration-panel" aria-labelledby="calendar-title">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">MICROSOFT 365</p>
              <h3 id="calendar-title">Heutige Termine</h3>
            </div>
            {calendar.status === "ready" && <span className="integration-count">{calendar.data.length}</span>}
          </div>
          <p className="integration-description">{today || "Dein Kalender für heute"}</p>
          {calendar.status === "loading" && <p className="integration-message">Termine werden geladen …</p>}
          {calendar.status === "idle" && (
            <p className="integration-message">
              {!outlookConfigured
                ? "Microsoft 365 in den Einstellungen konfigurieren."
                : !outlookConnected
                  ? "Verbinde Microsoft 365, um deinen Kalender zu sehen."
                  : "Kalender wird geladen."}
            </p>
          )}
          {calendar.status === "error" && (
            <p className="integration-message error-message">{calendar.error}</p>
          )}
          {calendar.status === "ready" && calendar.data.length === 0 && (
            <p className="integration-message">Für heute sind keine Termine eingetragen.</p>
          )}
          {calendar.status === "ready" && calendar.data.length > 0 && (
            <div className="calendar-list">
              {calendar.data.map((event) => (
                <div className="calendar-row" key={event.id}>
                  <span className="calendar-time">
                    {event.isAllDay ? "Ganztägig" : eventTime(event.start.dateTime)}
                  </span>
                  <span className="calendar-main">
                    <strong>{event.subject || "Ohne Titel"}</strong>
                    {event.location?.displayName && <span>{event.location.displayName}</span>}
                  </span>
                  {event.webLink && (
                    <a className="event-link" href={event.webLink} target="_blank" rel="noreferrer" aria-label="Termin in Outlook öffnen">↗</a>
                  )}
                </div>
              ))}
            </div>
          )}
        </article>
      </div>

      <article className="panel work-todos-panel" id="work-todos">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">DEINE PERSÖNLICHEN ARBEITSAUFGABEN</p>
            <h3>Arbeitstodos</h3>
          </div>
          <span className="integration-count">{openTodos} offen</span>
        </div>
        <p className="integration-description">Ergänze hier Aufgaben, die nicht als Jira-Ticket erfasst sind.</p>
        {todos.length === 0 && <p className="integration-message">Noch keine eigenen Arbeitstodos eingetragen.</p>}
        {todos.length > 0 && (
          <div className="work-todo-list">
            {todos.map((todo) => (
              <label className={`work-todo-row${todo.done ? " todo-done" : ""}`} key={todo.id}>
                <input
                  type="checkbox"
                  checked={todo.done}
                  onChange={() => setTodos((current) => current.map((item) => item.id === todo.id ? { ...item, done: !item.done } : item))}
                />
                <span>{todo.title}</span>
              </label>
            ))}
          </div>
        )}
        <form className="work-todo-form" onSubmit={addTodo}>
          <input
            aria-label="Neues Arbeitstodo"
            placeholder="Zusätzliche Aufgabe oder Todo hinzufügen …"
            value={newTodo}
            onChange={(event) => setNewTodo(event.target.value)}
          />
          <button type="submit" disabled={!newTodo.trim()} className="connect-button">Todo hinzufügen</button>
        </form>
      </article>
    </section>
  );
}
