import { notFound } from "next/navigation";
import { connectDB } from "@/lib/mongodb";
import Quiz from "@/lib/models/Quiz";
import QuizTaker from "@/components/QuizTaker";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function QuizPage({ params }) {
  const { code } = await params;
  await connectDB();
  const quiz = await Quiz.findOne({ code: code.toUpperCase(), status: "published" }).lean();
  if (!quiz) notFound();

  // Only the basic details. The questions are sent after the student presses Start.
  const safe = {
    title: quiz.title,
    className: quiz.className,
    subject: quiz.subject,
    timeLimitMin: quiz.timeLimitMin || 0,
    questionCount: quiz.questions.length,
  };
  return <QuizTaker code={code} quiz={safe} />;
}
