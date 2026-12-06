"use client";

import { useState, type FormEvent } from "react";
import {
  initialIntegrationSettings,
  type IntegrationSettings,
} from "./integration-settings";

export function SettingsDialog({
  settings,
  onClose,
  onSave,
}: {
  settings: IntegrationSettings;
  onClose: () => void;
  onSave: (settings: IntegrationSettings) => void;
}) {
  const [draft, setDraft] = useState(settings);

  function update(field: keyof IntegrationSettings, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const redirectUri = draft.microsoftRedirectUri.trim() || `${window.location.origin}/`;
    onSave({
      ...draft,
      jiraBaseUrl: draft.jiraBaseUrl.trim().replace(/\/+$/, ""),
      jiraEmail: draft.jiraEmail.trim(),
      jiraApiToken: draft.jiraApiToken.trim(),
      microsoftClientId: draft.microsoftClientId.trim(),
      microsoftTenantId: draft.microsoftTenantId.trim(),
      microsoftRedirectUri: redirectUri,
    });
    onClose();
  }

  function clearSettings() {
    setDraft(initialIntegrationSettings);
    onSave(initialIntegrationSettings);
    onClose();
  }

  return (
    <div className="settings-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section
        className="settings-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div className="settings-heading">
          <div>
            <p className="eyebrow">VERBINDUNGEN</p>
            <h2 id="settings-title">Einstellungen</h2>
          </div>
          <button type="button" className="settings-close" aria-label="Einstellungen schließen" onClick={onClose}>×</button>
        </div>

        <p className="settings-warning">
          Zugangsdaten werden in diesem Browser gespeichert. Das Jira-Token ist für Skripte der Seite lesbar.
          Nutze die App daher nur auf einem privaten Gerät und lade keine unbekannten Skripte oder Erweiterungen.
        </p>

        <form className="settings-form" onSubmit={save}>
          <fieldset>
            <legend>Jira Cloud</legend>
            <label>
              Jira URL
              <input
                type="url"
                autoComplete="url"
                placeholder="https://firma.atlassian.net"
                value={draft.jiraBaseUrl}
                onChange={(event) => update("jiraBaseUrl", event.target.value)}
              />
            </label>
            <label>
              Jira E-Mail-Adresse
              <input
                type="email"
                autoComplete="email"
                placeholder="name@firma.de"
                value={draft.jiraEmail}
                onChange={(event) => update("jiraEmail", event.target.value)}
              />
            </label>
            <label>
              Jira API-Token
              <input
                type="password"
                autoComplete="new-password"
                placeholder={settings.jiraApiToken ? "Gespeichertes Token" : "API-Token einfügen"}
                value={draft.jiraApiToken}
                onChange={(event) => update("jiraApiToken", event.target.value)}
              />
            </label>
          </fieldset>

          <fieldset>
            <legend>Microsoft 365 / Outlook</legend>
            <label>
              Application (Client) ID
              <input
                type="text"
                autoComplete="off"
                placeholder="Entra-App-ID"
                value={draft.microsoftClientId}
                onChange={(event) => update("microsoftClientId", event.target.value)}
              />
            </label>
            <label>
              Tenant-ID oder Domain
              <input
                type="text"
                autoComplete="off"
                placeholder="Tenant-ID oder organizations"
                value={draft.microsoftTenantId}
                onChange={(event) => update("microsoftTenantId", event.target.value)}
              />
            </label>
            <label>
              Redirect-URI (SPA)
              <input
                type="url"
                autoComplete="url"
                placeholder={typeof window === "undefined" ? "http://localhost:3000/" : `${window.location.origin}/`}
                value={draft.microsoftRedirectUri}
                onChange={(event) => update("microsoftRedirectUri", event.target.value)}
              />
            </label>
            <p className="settings-hint">
              Verwende in Entra eine SPA-Registrierung mit derselben Redirect-URI und der delegierten Berechtigung Calendars.ReadBasic. Ein Client-Secret wird nicht benötigt.
            </p>
          </fieldset>

          <div className="settings-actions">
            <button type="button" className="settings-clear" onClick={clearSettings}>Felder leeren</button>
            <button type="button" className="settings-cancel" onClick={onClose}>Abbrechen</button>
            <button type="submit" className="connect-button">Einstellungen speichern</button>
          </div>
        </form>
      </section>
    </div>
  );
}
