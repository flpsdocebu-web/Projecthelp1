"use client";

import { useEffect, useId, useState } from "react";
import { activityPeriods, type ActivityPeriod } from "@/lib/recent-las-activity";
import { learningAreaLabel, resourceTermLabel } from "@/lib/learning-area-uploads";
import ResourceCard from "./ResourceCard";

type Entry = { id: string; title: string; learningArea: string; gradeLevel: string; term: string; lastAccess: string; previews: number; downloads: number; prints: number };
type History = { resources: Entry[]; start: string; end: string; hasMore: boolean };
const dateLabel = (value: string) => new Date(value).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" });

export default function RecentLasActivity() {
  const id = useId();
  const [period, setPeriod] = useState<ActivityPeriod>("day");
  const [history, setHistory] = useState<History | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [signedOut, setSignedOut] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [selected, setSelected] = useState<{ entry: Entry; sequence: number } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    setHistory(null); setLoading(true); setError(""); setSignedOut(false);
    async function load() {
      if (busy) return;
      busy = true;
      try {
        const response = await fetch(`/api/activity/recent?period=${period}`, { cache: "no-store", signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 401) { setSignedOut(true); setHistory(null); setError(""); return; }
        const result = await response.json();
        if (!response.ok || !Array.isArray(result.resources)) throw new Error(result.error || "Your LAS activity could not be loaded.");
        if (!controller.signal.aborted) { setHistory(result); setSignedOut(false); setError(""); }
      } catch { if (!controller.signal.aborted) setError("Your LAS activity could not be refreshed. Please retry."); }
      finally { busy = false; if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    const timer = window.setInterval(load, 30_000);
    window.addEventListener("las-activity-recorded", load);
    window.addEventListener("focus", load);
    return () => { controller.abort(); window.clearInterval(timer); window.removeEventListener("las-activity-recorded", load); window.removeEventListener("focus", load); };
  }, [period, refresh]);

  return <section className="recent-las-activity" aria-labelledby={`${id}-title`}>
    <header><div><span>Your learning history</span><h2 id={`${id}-title`}>Recent LAS activity</h2><p>Reopen the Learning Activity Sheets you previewed, downloaded, or printed.</p></div><button type="button" disabled={loading} onClick={() => setRefresh((value) => value + 1)}>{loading ? "Loading…" : "Refresh activity"}</button></header>
    <div className="recent-las-periods" role="group" aria-label="Activity period">{activityPeriods.map((entry) => <button type="button" key={entry.key} aria-pressed={period === entry.key} onClick={() => setPeriod(entry.key)}>{entry.label}</button>)}</div>
    <p className="recent-las-scope">Only your account’s activity is shown. Yesterday, last month, and last year use Manila calendar dates; the first two filters are rolling time windows.</p>
    {loading && !history && !signedOut && <p role="status">Loading your LAS activity…</p>}
    {signedOut && <p className="recent-las-empty">Sign in to view your personal LAS activity. <a href="/login1/">Log in</a></p>}
    {error && <p className="recent-las-error" role="alert">{error}</p>}
    {history && !error && !signedOut && <>
      <p className="recent-las-range">{dateLabel(history.start)} – {dateLabel(history.end)} · Manila time</p>
      {history.resources.length ? <ul className="recent-las-list">{history.resources.map((entry) => <li key={entry.id}><button type="button" className="recent-las-entry" aria-label={`Open ${entry.title}`} onClick={() => setSelected((previous) => ({ entry, sequence: (previous?.sequence || 0) + 1 }))}>
        <span className="recent-las-file-icon" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6ZM14 2v6h6M8 13h8M8 17h5"/></svg></span>
        <span className="recent-las-entry-details"><strong>{entry.title}</strong><span>{learningAreaLabel(entry.learningArea)} · {entry.gradeLevel} · {resourceTermLabel(entry.term)}</span><small>{entry.previews} previews · {entry.downloads} downloads · {entry.prints} prints</small></span>
        <span className="recent-las-entry-time"><time dateTime={entry.lastAccess}>{dateLabel(entry.lastAccess)}</time><b>Open LAS →</b></span>
      </button></li>)}</ul> : <p className="recent-las-empty">No LAS access was recorded for your account in this period. Try another time filter.</p>}
      <p className="recent-las-note">{history.hasMore ? "Showing the 50 most recently accessed LAS in this period. " : ""}Each LAS appears once, ordered by your latest access. Refreshes every 30 seconds.</p>
    </>}
    {selected && <ResourceCard key={`${selected.entry.id}-${selected.sequence}`} autoPreview previewOnly item={{ id: selected.entry.id, title: selected.entry.title, subject: learningAreaLabel(selected.entry.learningArea), grade: selected.entry.gradeLevel, term: resourceTermLabel(selected.entry.term), pages: 0, color: "", uploaded: true }} />}
  </section>;
}
