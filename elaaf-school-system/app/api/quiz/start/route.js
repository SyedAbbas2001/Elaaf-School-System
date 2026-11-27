import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import Quiz from "@/lib/models/Quiz";
import Attempt from "@/lib/models/Attempt";
import QuizStart from "@/lib/models/QuizStart";

const ALREADY_DONE = "You have already attempted this quiz. It can only be taken once.";
const ALREADY_STARTED = "You have already started this quiz, so it counts as your attempt. Please ask your teacher if you need another chance.";

// Pressing Start counts as the attempt. The questions are sent only after this succeeds.
export async function POST(req) {
  const { code, studentName, rollNo, className } = await req.json();
  if (!studentName?.trim() || !rollNo?.trim()) {
    return NextResponse.json({ error: "Enter your name and roll number" }, { status: 400 });
  }
  await connectDB();
  const quiz = await Quiz.findOne({ code: String(code).toUpperCase(), status: "published" });
  if (!quiz) return NextResponse.json({ error: "This quiz was not found or is closed" }, { status: 404 });

  const filter = { quiz: quiz._id, rollNo: rollNo.trim(), className: (className || quiz.className).trim() };

  if (await Attempt.exists(filter)) return NextResponse.json({ error: ALREADY_DONE }, { status: 409 });

  // creates the start record, or returns the one that already exists
  const previous = await QuizStart.findOneAndUpdate(
    filter,
    { $setOnInsert: { studentName: studentName.trim(), startedAt: new Date(), submitted: false } },
    { upsert: true }
  );
  if (previous) return NextResponse.json({ error: previous.submitted ? ALREADY_DONE : ALREADY_STARTED }, { status: 409 });

  // correctIndex is intentionally not sent to the browser
  return NextResponse.json({ questions: quiz.questions.map((q) => ({ text: q.text, options: q.options, marks: q.marks })) });
}
