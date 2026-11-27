import Link from "next/link";
import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import Quiz from "@/lib/models/Quiz";
import Attempt from "@/lib/models/Attempt";
import User from "@/lib/models/User";
import { CLASSES, SUBJECTS } from "@/lib/constants";
import { param } from "@/lib/diaryQuery";
import { subClass, subStyle } from "@/lib/scheduleCore";
import "./quizzes.css";

export const dynamic = "force-dynamic";

const BASE = "/portal/dashboard/quizzes";
const SEARCH_LIMIT = 100;
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const byOrder = (list) => (a, b) => {
  const i = list.indexOf(a);
  const j = list.indexOf(b);
  return (i < 0 ? 999 : i) - (j < 0 ? 999 : j) || String(a).localeCompare(String(b));
};
const shortDate = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Karachi" });
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export default async function QuizzesPage({ searchParams }) {
  const sp = await searchParams;
  const session = await getServerSession(authOptions);
  const admin = session.user.role === "admin";
  await connectDB();

  const className = param(sp, "className");
  const status = ["published", "draft"].includes(param(sp, "status")) ? param(sp, "status") : "";
  const q = param(sp, "q").trim();

  // teachers only ever see their own quizzes
  const base = admin ? {} : { teacher: new mongoose.Types.ObjectId(session.user.id) };
  const filter = { ...base };
  if (status) filter.status = status;
  if (q) filter.title = { $regex: escapeRegex(q), $options: "i" };

  const project = { title: 1, className: 1, subject: 1, status: 1, teacher: 1, code: 1, createdAt: 1, qCount: { $size: { $ifNull: ["$questions", []] } } };
  const [groups, statusCounts, allIds, classRows, searchRows] = await Promise.all([
    Quiz.aggregate([{ $match: filter }, { $group: { _id: { c: "$className", s: "$subject", st: "$status" }, n: { $sum: 1 } } }]),
    Quiz.aggregate([{ $match: base }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
    Quiz.distinct("_id", base),
    className ? Quiz.aggregate([{ $match: { ...filter, className } }, { $sort: { createdAt: -1 } }, { $project: project }]) : [],
    !className && q ? Quiz.aggregate([{ $match: filter }, { $sort: { createdAt: -1 } }, { $limit: SEARCH_LIMIT }, { $project: project }]) : [],
  ]);

  const shown = [...classRows, ...searchRows];
  const shownIds = shown.map((r) => r._id);
  const [submissionsAll, perQuiz, teachers] = await Promise.all([
    allIds.length ? Attempt.countDocuments({ quiz: { $in: allIds } }) : 0,
    shownIds.length ? Attempt.aggregate([{ $match: { quiz: { $in: shownIds } } }, { $group: { _id: "$quiz", n: { $sum: 1 } } }]) : [],
    admin && shown.length ? User.find({ _id: { $in: [...new Set(shown.map((r) => String(r.teacher)))] } }).select("name email").lean() : [],
  ]);
  const submissionsOf = Object.fromEntries(perQuiz.map((x) => [String(x._id), x.n]));
  const nameOf = Object.fromEntries(teachers.map((u) => [String(u._id), u.name || u.email]));
  const published = statusCounts.find((s) => s._id === "published")?.n || 0;
  const drafts = statusCounts.find((s) => s._id === "draft")?.n || 0;

  // one card per class
  const classes = {};
  for (const g of groups) {
    const c = (classes[g._id.c] ||= { name: g._id.c, total: 0, published: 0, drafts: 0, subjects: {} });
    c.total += g.n;
    if (g._id.st === "published") c.published += g.n;
    else c.drafts += g.n;
    c.subjects[g._id.s] = (c.subjects[g._id.s] || 0) + g.n;
  }
  const cards = Object.values(classes).sort((a, b) => byOrder(CLASSES)(a.name, b.name));

  // the quizzes of the chosen class, grouped by subject
  const bySubject = {};
  for (const r of classRows) (bySubject[r.subject] ||= []).push(r);
  const subjectOrder = Object.keys(bySubject).sort(byOrder(SUBJECTS));

  const href = (over = {}) => {
    const cur = { className, status, q, ...over };
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(cur)) if (v) p.set(k, v);
    const s = p.toString();
    return BASE + (s ? `?${s}` : "");
  };
  const filtered = Boolean(status || q);

  const Row = ({ r, showClass }) => {
    const id = String(r._id);
    return (
      <li className="qz-row">
        <div className="qz-main">
          <Link href={`${BASE}/${id}`} className="qz-name">{r.title}</Link>
          <span className="qz-meta">
            {showClass && <b>{r.className}, {r.subject}</b>}
            <span>{plural(r.qCount, "question", "questions")}</span>
            <span>{plural(submissionsOf[id] || 0, "submission", "submissions")}</span>
            {admin && <span>by {nameOf[String(r.teacher)] || "Unknown"}</span>}
            <span>{shortDate(r.createdAt)}</span>
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}> 
         <div className="qz-side">
          <span className={`pt-badge ${r.status === "published" ? "live" : ""}`}>{r.status === "published" ? "Published" : "Draft"}</span>
          <code>{r.code}</code>
        </div>
        <div className="qz-actions">
          <Link href={`${BASE}/${id}`}>Edit</Link>
          <Link href={`${BASE}/${id}/results`}>Results</Link>
        </div>
        </div>
        
      </li>
    );
  };

  return (
    <>
      <div className="qz-top">
        <div className="pt-head" style={{ margin: 0 }}>
          <h1>{admin ? "All quizzes" : "My quizzes"}</h1>
          <p>Choose a class to see its subjects and quizzes.</p>
        </div>
        <Link className="pt-btn" href={`${BASE}/new`}>Create quiz</Link>
      </div>

      <div className="qz-stats">
        <div><b>{published + drafts}</b><span>Quizzes</span></div>
        <div><b>{published}</b><span>Published</span></div>
        <div><b>{drafts}</b><span>Drafts</span></div>
        <div><b>{submissionsAll}</b><span>Submissions</span></div>
      </div>

      <div className="qz-bar">
        <form method="GET" action={BASE} className="qz-search" role="search">
          {className && <input type="hidden" name="className" value={className} />}
          {status && <input type="hidden" name="status" value={status} />}
          <input type="search" name="q" defaultValue={q} placeholder="Search by quiz title" aria-label="Search by quiz title" />
          <button className="pt-btn">Search</button>
        </form>
        <div className="qz-seg" aria-label="Status">
          {[["", "All"], ["published", "Published"], ["draft", "Draft"]].map(([v, label]) => (
            <Link key={label} href={href({ status: v })} className={status === v ? "on" : ""}>{label}</Link>
          ))}
        </div>
        {filtered && <Link href={BASE} className="qz-clear">Clear</Link>}
      </div>

      {cards.length === 0 ? (
        <div className="qz-empty">
          <p>{filtered ? "No quizzes match your search." : "No quizzes have been created yet."}</p>
          {!filtered && <Link className="pt-btn" href={`${BASE}/new`}>Create the first quiz</Link>}
        </div>
      ) : (
        <div className="qz-classes">
          {cards.map((c) => {
            const names = Object.keys(c.subjects).sort(byOrder(SUBJECTS));
            return (
              <Link key={c.name} href={className === c.name ? href({ className: "" }) : `${href({ className: c.name })}#panel`} className={`qz-cc ${className === c.name ? "on" : ""}`} aria-current={className === c.name ? "true" : undefined}>
                <span className="qz-cc-top">
                  <strong>{c.name}</strong>
                  <em>{plural(c.total, "quiz", "quizzes")}</em>
                </span>
                <span className="qz-cc-stats">{c.published} published, {c.drafts} {c.drafts === 1 ? "draft" : "drafts"}</span>
                <span className="qz-cc-subjects">
                  {names.slice(0, 4).map((s) => (
                    <span key={s} className={`pt-subtag ${subClass(s)}`} style={subStyle(s)}>{s}</span>
                  ))}
                  {names.length > 4 && <span className="qz-more">+{names.length - 4}</span>}
                </span>
              </Link>
            );
          })}
        </div>
      )}

      {className && (
        <section className="qz-panel" id="panel" aria-label={`${className} quizzes`}>
          <div className="qz-panel-head">
            <h2>{className}</h2>
            <Link href={href({ className: "" })} className="qz-clear">Close</Link>
          </div>
          {classRows.length === 0 ? (
            <p className="qz-none">No quizzes in {className}{filtered ? " match these filters" : " yet"}.</p>
          ) : (
            subjectOrder.map((s) => (
              <div className="qz-subject" key={s}>
                <h3>
                  <span className={`pt-subtag ${subClass(s)}`} style={subStyle(s)}>{s}</span>
                  <small>{plural(bySubject[s].length, "quiz", "quizzes")}</small>
                </h3>
                <ul className="qz-list">{bySubject[s].map((r) => <Row key={String(r._id)} r={r} />)}</ul>
              </div>
            ))
          )}
        </section>
      )}

      {!className && q && searchRows.length > 0 && (
        <section className="qz-panel" id="panel" aria-label="Search results">
          <div className="qz-panel-head">
            <h2>Search results</h2>
            <span className="qz-none" style={{ margin: 0 }}>{searchRows.length >= SEARCH_LIMIT ? `First ${SEARCH_LIMIT}` : plural(searchRows.length, "quiz", "quizzes")}</span>
          </div>
          <ul className="qz-list">{searchRows.map((r) => <Row key={String(r._id)} r={r} showClass />)}</ul>
        </section>
      )}
    </>
  );
}