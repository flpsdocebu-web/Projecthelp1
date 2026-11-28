"use client";

import { useEffect, useId, useRef, useState } from "react";
import { activityPeriods, type ActivityPeriod } from "@/lib/recent-las-activity";
import { learningAreaLabel, resourceTermLabel } from "@/lib/learning-area-uploads";
import ResourceCard from "./ResourceCard";

type Entry = { id: string; title: string; learningArea: string; gradeLevel: string; term: string; lastAccess: string; previews: number; downloads: number; prints: number };
type History = { resources: Entry[]; start: string; end: string; hasMore: boolean };
const dateLabel = (value: string) => new Date(value).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" });

export default function RecentLasActivity() {
  const id = useId();
  const [period, setPeriod] = useState<ActivityPeriod | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [signedOut, setSignedOut] = useState(false);
  const [selected, setSelected] = useState<{ entry: Entry; sequence: number } | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    if (!period) { setHistory(null); setLoading(false); setError(""); return; }
    const controller = new AbortController();
    controllerRef.current = controller;
    let busy = false;
    setHistory(null); setLoading(true); setLoadingMore(false); setError(""); setSignedOut(false);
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
    const timer = window.setInterval(load, 60_000);
    window.addEventListener("las-activity-recorded", load);
    window.addEventListener("focus", load);
    return () => { controller.abort(); window.clearInterval(timer); window.removeEventListener("las-activity-recorded", load); window.removeEventListener("focus", load); };
  }, [period]);

  async function loadMore() {
    const controller = controllerRef.current;
    if (!period || !history || !controller || loadingMore) return;
    setLoadingMore(true);
    try {
      const response = await fetch(`/api/activity/recent?period=${period}&offset=${history.resources.length}`, { cache: "no-store", signal: controller.signal });
      const result = await response.json();
      if (!response.ok || !Array.isArray(result.resources)) throw new Error("Unable to load more activity.");
      if (!controller.signal.aborted) setHistory((previous) => previous ? { ...result, resources: [...new Map([...previous.resources, ...result.resources].map((entry: Entry) => [entry.id, entry])).values()] } : result);
    } catch { if (!controller.signal.aborted) setError("More LAS activity could not be loaded. Please retry."); }
    finally { if (!controller.signal.aborted) setLoadingMore(false); }
  }

  return <section className="recent-las-activity" aria-labelledby={`${id}-title`}>
    <header><div><h2 id={`${id}-title`}>Recent LAS activity</h2></div></header>
    <div className="recent-las-accordion">{activityPeriods.map((entry) => <div className="recent-las-fold" key={entry.key}>
      <h3><button type="button" id={`${id}-${entry.key}-toggle`} className="recent-las-fold-toggle" aria-expanded={period === entry.key} aria-controls={`${id}-${entry.key}-panel`} onClick={() => setPeriod((current) => current === entry.key ? null : entry.key)}><span>{entry.label}</span><span className="recent-las-chevron" aria-hidden="true">⌄</span></button></h3>
      <div id={`${id}-${entry.key}-panel`} role="region" aria-labelledby={`${id}-${entry.key}-toggle`} hidden={period !== entry.key} className="recent-las-fold-content">
    {period === entry.key && <>
    {loading && !history && !signedOut && <p role="status">Loading LAS…</p>}
    {signedOut && <p className="recent-las-empty"><a href="/login1/">Log in to view activity</a></p>}
    {error && <p className="recent-las-error" role="alert">{error}</p>}
    {history && !error && !signedOut && <>
      {history.resources.length ? <ul className="recent-las-list">{history.resources.map((entry) => <li key={entry.id}><button type="button" className="recent-las-entry" aria-label={`Open ${entry.title}`} onClick={() => setSelected((previous) => ({ entry, sequence: (previous?.sequence || 0) + 1 }))}>
        <span className="recent-las-file-icon" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6ZM14 2v6h6M8 13h8M8 17h5"/></svg></span>
        <span className="recent-las-entry-details"><strong>{entry.title}</strong><span>{learningAreaLabel(entry.learningArea)} · {entry.gradeLevel} · {resourceTermLabel(entry.term)}</span><small>{entry.previews} previews · {entry.downloads} downloads · {entry.prints} prints</small></span>
        <span className="recent-las-entry-time"><time dateTime={entry.lastAccess}>{dateLabel(entry.lastAccess)}</time><b>Open LAS →</b></span>
      </button></li>)}</ul> : <p className="recent-las-empty">No LAS accessed.</p>}
      {history.hasMore && <button type="button" className="recent-las-more" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? "Loading…" : "Show more LAS"}</button>}
    </>}
    </>}
      </div>
    </div>)}</div>
    {selected && <ResourceCard key={`${selected.entry.id}-${selected.sequence}`} autoPreview previewOnly item={{ id: selected.entry.id, title: selected.entry.title, subject: learningAreaLabel(selected.entry.learningArea), grade: selected.entry.gradeLevel, term: resourceTermLabel(selected.entry.term), pages: 0, color: "", uploaded: true }} />}
  </section>;
}
