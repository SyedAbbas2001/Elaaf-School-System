import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Quiz from "@/lib/models/Quiz";
import Attempt from "@/lib/models/Attempt";
import QuizStart from "@/lib/models/QuizStart";
import { notifySubmission } from "@/lib/notify";

const GRACE_SECONDS = 90; // extra time allowed for a slow connection

// Marking happens only on the server; correct answers never reach the student browser
export async function POST(req) {
  const { code, rollNo, className, answers, tabSwitches } = await req.json();
  if (!rollNo?.trim()) return NextResponse.json({ error: "Enter your roll number" }, { status: 400 });

  await connectDB();
  const quiz = await Quiz.findOne({ code: String(code).toUpperCase(), status: "published" });
  if (!quiz) return NextResponse.json({ error: "This quiz was not found or is closed" }, { status: 404 });

  const filter = { quiz: quiz._id, rollNo: rollNo.trim(), className: (className || quiz.className).trim() };
  const start = await QuizStart.findOne(filter);
  if (!start) return NextResponse.json({ error: "Please start the quiz first" }, { status: 400 });
  if (start.submitted) return NextResponse.json({ error: "This quiz has already been submitted" }, { status: 409 });

  // the time limit is checked here too, not only in the browser
  if (quiz.timeLimitMin > 0 && Date.now() > new Date(start.startedAt).getTime() + (quiz.timeLimitMin * 60 + GRACE_SECONDS) * 1000) {
    return NextResponse.json({ error: "Time is over, so your answers could not be accepted. Please ask your teacher." }, { status: 400 });
  }

  // claim the submission, so pressing the button twice cannot create two results
  const claimed = await QuizStart.findOneAndUpdate({ _id: start._id, submitted: false }, { $set: { submitted: true } });
  if (!claimed) return NextResponse.json({ error: "This quiz has already been submitted" }, { status: 409 });

  let score = 0;
  let total = 0;
  quiz.questions.forEach((q, i) => {
    total += q.marks;
    if (answers?.[i] === q.correctIndex) score += q.marks;
  });

  await Attempt.create({
    quiz: quiz._id,
    studentName: start.studentName,
    rollNo: filter.rollNo,
    className: filter.className,
    answers: (answers || []).map((a) => (typeof a === "number" ? a : -1)),
    score,
    total,
    tabSwitches: Math.min(Math.max(Number(tabSwitches) || 0, 0), 50),
  });
  await notifySubmission({ quiz, studentName: start.studentName, rollNo: filter.rollNo, className: filter.className, score, total }); // tells the quiz owner who submitted
  return NextResponse.json({ score, total });
}
