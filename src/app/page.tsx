"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { WorkdayPanel } from "./workday-panel";
import { usePersistentState } from "./use-persistent-state";
import { SettingsDialog } from "./settings-dialog";
import { initialIntegrationSettings } from "./integration-settings";

type HabitIcon = "water" | "move" | "read";

type Task = {
  id: number;
  title: string;
  time: string;
  category: string;
  done: boolean;
};

type Habit = {
  id: number;
  title: string;
  detail: string;
  icon: HabitIcon;
  done: boolean;
};

const initialTasks: Task[] = [
  { id: 1, title: "Wochenplan fertigstellen", time: "09:30", category: "Planung", done: true },
  { id: 2, title: "Angebot an das Team senden", time: "11:00", category: "Arbeit", done: false },
  { id: 3, title: "Mittagspause & kleiner Spaziergang", time: "12:30", category: "Pause", done: false },
  { id: 4, title: "Abendessen vorbereiten", time: "18:00", category: "Privat", done: false },
];

const initialHabits: Habit[] = [
  { id: 1, title: "Wasser trinken", detail: "6 von 8 Gläsern", icon: "water", done: false },
  { id: 2, title: "Bewegung", detail: "20 Minuten aktiv", icon: "move", done: true },
  { id: 3, title: "Lesen", detail: "10 Seiten", icon: "read", done: false },
];

function Icon({
  name,
  size = 20,
}: {
  name: "grid" | "check" | "spark" | "book" | "plus" | "arrow" | "clock" | "sun" | "water" | "move" | "read" | "menu" | "calendar" | "settings";
  size?: number;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "grid":
      return <svg {...common}><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></svg>;
    case "check":
      return <svg {...common}><path d="m5 12 4 4L19 6" /><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" /></svg>;
    case "spark":
      return <svg {...common}><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z" /></svg>;
    case "book":
      return <svg {...common}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21V5.5Z" /><path d="M4 17.5A2.5 2.5 0 0 1 6.5 15H20" /><path d="M8 7h8" /></svg>;
    case "plus":
      return <svg {...common}><path d="M12 5v14M5 12h14" /></svg>;
    case "arrow":
      return <svg {...common}><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>;
    case "clock":
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
    case "sun":
      return <svg {...common}><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></svg>;
    case "water":
      return <svg {...common}><path d="M12 3s-6 6.4-6 11a6 6 0 0 0 12 0c0-4.6-6-11-6-11Z" /><path d="M9 15a3 3 0 0 0 3 3" /></svg>;
    case "move":
      return <svg {...common}><circle cx="12" cy="5" r="2" /><path d="m10 22 2-7 2 7m-6-9 4-3 4 3m-8 0-3 4m11-4 3 4" /></svg>;
    case "read":
      return <svg {...common}><path d="M12 7v14" /><path d="M3 18V5a1 1 0 0 1 1-1h4a4 4 0 0 1 4 4 4 4 0 0 1 4-4h4a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-4a4 4 0 0 0-4 2 4 4 0 0 0-4-2H4a1 1 0 0 1-1-1Z" /></svg>;
    case "menu":
      return <svg {...common}><path d="M4 6h16M4 12h16M4 18h16" /></svg>;
    case "calendar":
      return <svg {...common}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></svg>;
    case "settings":
      return <svg {...common}><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V4a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z" /></svg>;
  }
}

export default function Home() {
  const [tasks, setTasks] = usePersistentState("mein-tag-tasks", initialTasks);
  const [habits, setHabits] = usePersistentState("mein-tag-habits", initialHabits);
  const [note, setNote] = usePersistentState("mein-tag-note", "");
  const [integrationSettings, setIntegrationSettings] = usePersistentState(
    "arbeitstag-integration-settings",
    initialIntegrationSettings,
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newTask, setNewTask] = useState("");
  const today = useSyncExternalStore(
    () => () => undefined,
    () => new Intl.DateTimeFormat("de-DE", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date()),
    () => "",
  );

  const completedTasks = tasks.filter((task) => task.done).length;
  const completedHabits = habits.filter((habit) => habit.done).length;

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newTask.trim();
    if (!title) return;
    setTasks((current) => [
      ...current,
      { id: Date.now(), title, time: "Ohne Uhrzeit", category: "Neu", done: false },
    ]);
    setNewTask("");
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Mein Tag – Startseite">
          <span className="brand-mark"><Icon name="spark" size={21} /></span>
          <span>mein<span className="brand-light">tag</span></span>
        </a>

        <div className="side-label">MENÜ</div>
        <nav className="side-nav" aria-label="Hauptnavigation">
          <a className="nav-link active" href="#overview"><Icon name="grid" /><span>Übersicht</span></a>
          <a className="nav-link" href="#workday"><Icon name="calendar" /><span>Arbeitstag</span></a>
          <a className="nav-link" href="#work-todos"><Icon name="check" /><span>Arbeitstodos</span></a>
          <a className="nav-link" href="#tasks"><Icon name="check" /><span>Meine Aufgaben</span><span className="nav-count">{tasks.filter((task) => !task.done).length}</span></a>
          <a className="nav-link" href="#habits"><Icon name="spark" /><span>Gewohnheiten</span></a>
          <a className="nav-link" href="#note"><Icon name="book" /><span>Notizen</span></a>
        </nav>

        <div className="sidebar-bottom">
          <div className="quote-card">
            <div className="quote-icon"><Icon name="sun" size={19} /></div>
            <p className="quote-text">Kleine Schritte jeden Tag führen zu großen Veränderungen.</p>
            <span className="quote-byline">DEIN GEDANKE FÜR HEUTE</span>
          </div>
          <div className="profile">
            <div className="avatar">H</div>
            <div className="profile-copy"><strong>Dein Bereich</strong><span>Dein persönliches Dashboard</span></div>
            <span className="profile-dot" aria-label="Lokal gespeichert" title="Lokal gespeichert" />
          </div>
        </div>
      </aside>

      <main className="main-content" id="overview">
        <header className="topbar">
          <div className="mobile-brand"><span className="brand-mark"><Icon name="spark" size={19} /></span>meintag</div>
          <div className="breadcrumb">Dein Bereich <span>/</span> <strong>Übersicht</strong></div>
          <div className="topbar-right">
            <span className="today-date"><Icon name="calendar" size={16} />{today}</span>
            <button
              type="button"
              className="settings-trigger"
              aria-label="Einstellungen"
              aria-expanded={settingsOpen}
              onClick={() => setSettingsOpen(true)}
            >
              <Icon name="settings" size={18} />
            </button>
            <div className="avatar top-avatar" aria-label="Profil">H</div>
          </div>
        </header>

        <div className="page-content">
          <section className="welcome-row">
            <div>
              <p className="eyebrow">DEIN PERSÖNLICHER ÜBERBLICK</p>
              <h1>Schön, dass du da bist <span className="wave">✳</span></h1>
              <p className="welcome-subtitle">Ein neuer Tag, eine neue Chance, deinen eigenen Rhythmus zu finden.</p>
            </div>
            <a className="primary-button" href="#tasks"><Icon name="plus" size={18} /> Tag planen</a>
          </section>

          <WorkdayPanel
            today={today}
            settings={integrationSettings}
            onOpenSettings={() => setSettingsOpen(true)}
          />

          <section className="stats-grid" aria-label="Tagesfortschritt">
            <article className="stat-card">
              <div className="stat-top"><span className="stat-icon mint"><Icon name="check" size={19} /></span><span className="stat-label">AUFGABEN</span></div>
              <div className="stat-value">{completedTasks}<span>/{tasks.length}</span></div>
              <div className="stat-foot"><span className="stat-indicator green-indicator" />Aufgaben erledigt</div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span className="stat-icon peach"><Icon name="spark" size={19} /></span><span className="stat-label">GEWOHNHEITEN</span></div>
              <div className="stat-value">{completedHabits}<span>/{habits.length}</span></div>
              <div className="stat-foot"><span className="stat-indicator peach-indicator" />Heute gepflegt</div>
            </article>
            <article className="stat-card focus-stat">
              <div className="stat-top"><span className="stat-icon lilac"><Icon name="clock" size={19} /></span><span className="stat-label">DEIN FOKUS</span></div>
              <div className="stat-value">01<span>h</span> 45<span>min</span></div>
              <div className="stat-foot"><span className="stat-indicator lilac-indicator" />Zeit für dich eingeplant</div>
            </article>
          </section>

          <section className="content-grid">
            <article className="panel tasks-panel" id="tasks">
              <div className="panel-heading">
                <div><p className="eyebrow">PERSÖNLICHER TAGESPLAN</p><h2>Dein Tagesplan</h2></div>
                <span className="panel-date">{today ? today.split(",")[0] : "Heute"}</span>
              </div>
              <div className="task-progress">
                <div className="progress-copy"><span>Dein Fortschritt</span><strong>{tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0}%</strong></div>
                <div className="progress-track"><span style={{ width: `${tasks.length ? (completedTasks / tasks.length) * 100 : 0}%` }} /></div>
              </div>
              <div className="task-list">
                {tasks.map((task) => (
                  <label className={`task-row${task.done ? " is-done" : ""}`} key={task.id}>
                    <input
                      type="checkbox"
                      checked={task.done}
                      onChange={() => setTasks((current) => current.map((item) => item.id === task.id ? { ...item, done: !item.done } : item))}
                    />
                    <span className="custom-checkbox"><Icon name="check" size={14} /></span>
                    <span className="task-main"><span className="task-title">{task.title}</span><span className="task-category">{task.category}</span></span>
                    <span className="task-time"><Icon name="clock" size={14} />{task.time}</span>
                  </label>
                ))}
                {tasks.length === 0 && <p className="empty-state">Noch keine Aufgaben. Füge unten deine erste hinzu.</p>}
              </div>
              <form className="add-task-form" onSubmit={addTask}>
                <span className="add-task-plus"><Icon name="plus" size={17} /></span>
                <input aria-label="Neue Aufgabe" placeholder="Eine Aufgabe hinzufügen ..." value={newTask} onChange={(event) => setNewTask(event.target.value)} />
                <button type="submit" disabled={!newTask.trim()} aria-label="Aufgabe hinzufügen"><Icon name="arrow" size={18} /></button>
              </form>
            </article>

            <article className="panel habits-panel" id="habits">
              <div className="panel-heading">
                <div><p className="eyebrow">GUT FÜR DICH</p><h2>Kleine Routinen</h2></div>
                <div className="habit-count">{completedHabits}<span>/{habits.length}</span></div>
              </div>
              <p className="panel-description">Jede kleine Gewohnheit zählt. Du machst das gut!</p>
              <div className="habit-list">
                {habits.map((habit) => (
                  <label className={`habit-row${habit.done ? " habit-done" : ""}`} key={habit.id}>
                    <span className={`habit-icon habit-${habit.icon}`}><Icon name={habit.icon} size={19} /></span>
                    <span className="habit-main"><strong>{habit.title}</strong><span>{habit.detail}</span></span>
                    <input
                      type="checkbox"
                      aria-label={`${habit.title} als erledigt markieren`}
                      checked={habit.done}
                      onChange={() => setHabits((current) => current.map((item) => item.id === habit.id ? { ...item, done: !item.done } : item))}
                    />
                    <span className="habit-toggle" />
                  </label>
                ))}
              </div>
              <div className="habit-note"><span className="note-spark">✳</span><span>Beständigkeit ist wichtiger als Perfektion.</span></div>
            </article>
          </section>

          <section className="bottom-grid">
            <article className="panel note-panel" id="note">
              <div className="panel-heading">
                <div><p className="eyebrow">PLATZ FÜR DEINE GEDANKEN</p><h2>Tagesnotiz</h2></div>
                <span className="note-save">Wird automatisch gespeichert</span>
              </div>
              <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Was geht dir heute durch den Kopf? Schreib es einfach auf ..." aria-label="Tagesnotiz" />
            </article>
            <article className="reminder-card">
              <span className="reminder-icon"><Icon name="sun" size={22} /></span>
              <p className="eyebrow">EINE KLEINE ERINNERUNG</p>
              <h2>Du musst nicht alles heute schaffen.</h2>
              <p>Wähle, was wirklich wichtig ist – und lass genug Raum zum Durchatmen.</p>
              <a href="#tasks">Zur Tagesplanung <Icon name="arrow" size={16} /></a>
            </article>
          </section>

          <footer className="page-footer"><span>Mit Ruhe und Absicht gestaltet.</span><span>Dein Tag gehört dir <span className="footer-heart">✳</span></span></footer>
        </div>
      </main>
      {settingsOpen && (
        <SettingsDialog
          settings={integrationSettings}
          onClose={() => setSettingsOpen(false)}
          onSave={setIntegrationSettings}
        />
      )}
    </div>
  );
}
