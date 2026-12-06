# Mein Tag

Ein persönliches Dashboard mit Jira-Cloud-Tickets, Outlook-Terminen für heute, eigenen Arbeitstodos und einer kopierbaren Daily-Zusammenfassung.

## Starten

```bash
npm install
npm run dev
```

Öffne die App über `http://localhost:3000` und konfiguriere die Verbindungen über das Zahnrad oben rechts. Es wird keine `.env`-Datei benötigt.

## Jira Cloud

Im Bereich **Einstellungen → Jira Cloud** die Jira-URL, Jira-E-Mail-Adresse und ein Jira-API-Token mit Leseberechtigung eintragen. Das Token wird im `localStorage` dieses Browsers gespeichert und für die Ticketabfrage an die serverseitige Route gesendet; dort wird es nicht dauerhaft gespeichert.

Die Suche zeigt alle für das Konto sichtbaren Issues mit `resolution IS EMPTY`.

## Outlook / Microsoft 365

In Microsoft Entra eine App-Registrierung als **Single-page application (SPA)** einrichten. Als Redirect-URI die Adresse der App eintragen, üblicherweise `http://localhost:3000/`. Die delegierte Microsoft-Graph-Berechtigung `Calendars.ReadBasic` hinzufügen und die erforderliche Zustimmung erteilen.

In den Einstellungen die Application (Client) ID, Tenant-ID bzw. `organizations` sowie exakt dieselbe Redirect-URI eintragen. Ein Client-Secret wird für die SPA nicht verwendet. **Outlook verbinden** öffnet die Microsoft-Anmeldung; die MSAL-Browserbibliothek verwaltet ihre Token im `localStorage`.

## Hinweis zu Zugangsdaten

Die Integrationseinstellungen und Microsoft-Token liegen im Browser-`localStorage`. Das Jira-API-Token ist dadurch für Skripte und Erweiterungen auf dieser Seite lesbar. Verwende die App nur auf einem vertrauenswürdigen privaten Gerät und veröffentliche sie nicht ohne zusätzliche Zugriffssicherung.
