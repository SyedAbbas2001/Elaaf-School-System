import { NextResponse } from "next/server";
import { getOwnedQuiz } from "@/lib/quizAccess";
import Attempt from "@/lib/models/Attempt";
import QuizStart from "@/lib/models/QuizStart";

// Lets one student take the quiz again: removes the start record (and the result, if there is one)
export async function POST(req, { params }) {
  const { id } = await params;
  const r = await getOwnedQuiz(id);
  if (r.error) return NextResponse.json({ error: "Not allowed" }, { status: r.error });

  const { rollNo, className } = await req.json();
  if (!rollNo || !className) return NextResponse.json({ error: "Missing roll number or class" }, { status: 400 });

  const filter = { quiz: r.quiz._id, rollNo: String(rollNo), className: String(className) };
  await Promise.all([Attempt.deleteMany(filter), QuizStart.deleteMany(filter)]);
  return NextResponse.json({ ok: true });
}
