"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ago = (t) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ${h === 1 ? "hour" : "hours"} ago`;
  const d = Math.round(h / 24);
  return `${d} ${d === 1 ? "day" : "days"} ago`;
};
const initials = (n) => String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const hue = (n) => [...String(n)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 0);

export default function NotificationBell() {
  const pathname = usePathname();
  const [data, setData] = useState({ todos: [], events: [], unseen: 0 });
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState(() => new Set()); // what was new when the bell was opened
  const btn = useRef(null);
  const latest = useRef(data);
  latest.current = data;

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } catch {}
  }, []);

  // load now, after every page change, when the tab is opened again, and every 30 seconds
  useEffect(() => {
    load();
  }, [load, pathname]);
  useEffect(() => {
    const t = setInterval(load, 30000);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  async function markSeen() {
    try {
      await fetch("/api/notifications/seen", { method: "POST" });
    } catch {}
    load();
  }
  function openPanel() {
    // the new ones stay highlighted while the panel is open, and the number on the bell goes away
    setFresh(new Set(latest.current.events.filter((e) => e.unseen).map((e) => e.id)));
    setOpen(true);
    markSeen();
  }
  const closePanel = useCallback(() => {
    setOpen(false);
    setFresh(new Set());
    markSeen();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (open) closePanel();
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        closePanel();
        btn.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, closePanel]);

  const isNew = (e) => e.unseen || fresh.has(e.id);
  const newOnes = data.events.filter(isNew);
  const earlier = data.events.filter((e) => !isNew(e));

  const Event = ({ e }) => (
    <Link href={e.href || "/portal/dashboard"} className={`pt-notif-item ${isNew(e) ? "new" : ""}`} onClick={closePanel}>
      <span className="pt-avatar" style={{ background: `hsl(${hue(e.actor)} 50% 40%)` }} aria-hidden="true">{initials(e.actor)}</span>
      <span className="pt-notif-text">
        <span><strong>{e.actor}</strong> {e.text}</span>
        <em>{ago(e.time)}</em>
      </span>
      {isNew(e) && <span className="pt-new-dot" aria-label="New" />}
    </Link>
  );

  return (
    <>
      <button ref={btn} type="button" className="pt-bell" aria-label={data.unseen ? `Notifications, ${data.unseen} new` : "Notifications"} aria-expanded={open} onClick={() => (open ? closePanel() : openPanel())}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {data.unseen > 0 ? <span className="pt-bell-badge">{data.unseen > 9 ? "9+" : data.unseen}</span> : data.todos.length > 0 ? <span className="pt-bell-dot" /> : null}
      </button>

      {open &&
        createPortal(
          <>
            <div className="pt-notif-shade" onClick={closePanel} aria-hidden="true" />
            <div className="pt-notif-panel" role="dialog" aria-label="Notifications">
              <div className="pt-notif-head"><strong>Notifications</strong></div>

              {newOnes.length > 0 && (
                <>
                  <p className="pt-notif-sec">New</p>
                  <ul className="pt-notif-list">{newOnes.map((e) => <li key={e.id}><Event e={e} /></li>)}</ul>
                </>
              )}

              {data.todos.length > 0 && (
                <>
                  <p className="pt-notif-sec">To do</p>
                  <ul className="pt-notif-list">
                    {data.todos.map((n) => (
                      <li key={n.id}>
                        <Link href={n.href} className="pt-notif-item" onClick={closePanel}>
                          <span className={`pt-notif-dot ${n.tone}`} aria-hidden="true" />
                          <span className="pt-notif-text"><strong>{n.title}</strong><span>{n.body}</span></span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {earlier.length > 0 && (
                <>
                  <p className="pt-notif-sec">Earlier</p>
                  <ul className="pt-notif-list">{earlier.map((e) => <li key={e.id}><Event e={e} /></li>)}</ul>
                </>
              )}

              {data.events.length === 0 && data.todos.length === 0 && <p className="pt-notif-empty">You are all caught up.</p>}
            </div>
          </>,
          document.body
        )}
    </>
  );
}
