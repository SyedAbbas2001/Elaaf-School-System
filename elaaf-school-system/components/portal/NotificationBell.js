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

export default function NotificationBell() {
  const pathname = usePathname();
  const [data, setData] = useState({ items: [], unread: 0 });
  const [open, setOpen] = useState(false);
  const btn = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } catch {}
  }, []);

  // load now, after every page change, when the tab is opened again, and once a minute
  useEffect(() => {
    load();
  }, [load, pathname]);
  useEffect(() => {
    const t = setInterval(load, 60000);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function markRead() {
    await fetch("/api/notifications/read", { method: "POST" });
    load();
  }

  const unreadStored = data.items.some((i) => i.unread);
  return (
    <>
      <button ref={btn} type="button" className="pt-bell" aria-label={data.unread ? `Notifications, ${data.unread} new` : "Notifications"} aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {data.unread > 0 && <span className="pt-bell-badge">{data.unread > 9 ? "9+" : data.unread}</span>}
      </button>

      {open &&
        createPortal(
          <>
            <div className="pt-notif-shade" onClick={() => setOpen(false)} aria-hidden="true" />
            <div className="pt-notif-panel" role="dialog" aria-label="Notifications">
              <div className="pt-notif-head">
                <strong>Notifications</strong>
                {unreadStored && <button type="button" onClick={markRead}>Mark all as read</button>}
              </div>
              {data.items.length === 0 ? (
                <p className="pt-notif-empty">You are all caught up.</p>
              ) : (
                <ul className="pt-notif-list">
                  {data.items.map((n) => (
                    <li key={n.id}>
                      <Link href={n.href || "/portal/dashboard"} className={`pt-notif-item ${n.unread || n.tone === "todo" || n.tone === "late" || n.tone === "info" ? "new" : ""}`} onClick={() => setOpen(false)}>
                        <span className={`pt-notif-dot ${n.tone}`} aria-hidden="true" />
                        <span className="pt-notif-text">
                          <strong>{n.title}</strong>
                          {n.body && <span>{n.body}</span>}
                          {n.time && <em>{ago(n.time)}</em>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>,
          document.body
        )}
    </>
  );
}
