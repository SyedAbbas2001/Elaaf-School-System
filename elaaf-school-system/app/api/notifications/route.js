import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import Notification from "@/lib/models/Notification";
import DiaryEntry from "@/lib/models/DiaryEntry";
import Quiz from "@/lib/models/Quiz";
import User from "@/lib/models/User";
import { loadConfig } from "@/lib/schedule";
import { dayFor, isSchoolDay, slotsFor, slotKey, quizMap, recentSchoolDays } from "@/lib/scheduleCore";
import { teacherTodos, adminTodos } from "@/lib/notifyRules";
import { todayPK, addDays, fmtDate, TZ } from "@/lib/dates";

export const dynamic = "force-dynamic";

// Everything for the bell: reminders worked out now, plus the notifications that were stored
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Please sign in first" }, { status: 401 });
  await connectDB();

  const uid = session.user.id;
  const admin = session.user.role === "admin";
  const today = todayPK();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }).format(new Date()));
  const cfg = await loadConfig();
  const schoolDay = isSchoolDay(today, cfg);

  // quizzes made for the schedule: today, plus the last two school days
  const past = recentSchoolDays(cfg, today, 2);
  const dates = dayFor(today, cfg) ? [...past, today] : past;
  const quizzes = dates.length ? await Quiz.find({ scheduledFor: { $in: dates } }).select("className subject status scheduledFor").lean() : [];
  const qm = quizMap(quizzes);
  const slots = dates.flatMap((d) => slotsFor(cfg, d)).map((s) => ({ ...s, published: qm[slotKey(s.date, s.className, s.subject)]?.status === "published" }));

  let todos;
  if (admin) {
    const [teachers, doneIds, awaitingReview] = await Promise.all([
      User.find({ role: "teacher", active: { $ne: false } }).select("_id").lean(),
      DiaryEntry.distinct("teacher", { date: today }),
      DiaryEntry.countDocuments({ reviewed: false, date: { $gte: addDays(today, -30) } }),
    ]);
    const done = new Set(doneIds.map(String));
    const todaySlots = slots.filter((s) => s.date === today);
    todos = adminTodos({
      hour,
      schoolDay,
      missingDiary: teachers.filter((t) => !done.has(String(t._id))).length,
      awaitingReview,
      unpublished: todaySlots.filter((s) => !s.published).length,
      totalToday: todaySlots.length,
      unassigned: todaySlots.filter((s) => !s.teacherId).length,
    });
  } else {
    const mine = slots.filter((s) => s.teacherId === uid);
    todos = teacherTodos({
      hour,
      schoolDay,
      diaryToday: Boolean(await DiaryEntry.exists({ teacher: uid, date: today })),
      quizzesToday: mine.filter((s) => s.date === today && !s.published).length,
      quizzesOverdue: mine.filter((s) => s.date < today && !s.published).length,
    });
  }

  // what happened: newest first; "unseen" means the person has not opened the bell since it arrived
  const stored = await Notification.find({ user: uid }).sort({ updatedAt: -1 }).limit(20).lean();
  const events = stored.map((n) => ({
    id: String(n._id),
    actor: n.actor,
    text: n.type === "diary" ? `added ${n.count} diary ${n.count === 1 ? "entry" : "entries"} for ${fmtDate(n.date)}` : n.text,
    href: n.href,
    time: n.updatedAt,
    unseen: !n.seenAt,
  }));

  // to-do reminders are listed separately and do not count towards the number on the bell
  return NextResponse.json({ todos, events, unseen: events.filter((e) => e.unseen).length });
}
