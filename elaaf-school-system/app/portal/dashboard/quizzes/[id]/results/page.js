import Link from "next/link";
import { notFound } from "next/navigation";
import { getOwnedQuiz } from "@/lib/quizAccess";
import Attempt from "@/lib/models/Attempt";
import QuizStart from "@/lib/models/QuizStart";
import PrintButton from "@/components/portal/PrintButton";
import RetakeButton from "@/components/portal/RetakeButton";

export const dynamic = "force-dynamic";

const pct = (a) => (a.total ? Math.round((a.score / a.total) * 100) : 0);
const when = (d) => new Date(d).toLocaleString("en-GB", { timeZone: "Asia/Karachi" });

export default async function ResultsPage({ params }) {
  const { id } = await params;
  const r = await getOwnedQuiz(id);
  if (r.error) notFound();
  const quiz = r.quiz;

  const [attempts, started] = await Promise.all([
    Attempt.find({ quiz: quiz._id }).lean(),
    // students who pressed Start but never submitted
    QuizStart.find({ quiz: quiz._id, submitted: false }).lean(),
  ]);

  const rows = [
    ...attempts.map((a) => ({ key: String(a._id), done: true, time: a.createdAt, a })),
    ...started.map((s) => ({ key: String(s._id), done: false, time: s.startedAt, s })),
  ].sort((x, y) => new Date(y.time) - new Date(x.time));

  const avg = attempts.length ? Math.round(attempts.reduce((sum, a) => sum + pct(a), 0) / attempts.length) : 0;
  const top = attempts.length ? Math.max(...attempts.map(pct)) : 0;

  return (
    <>
      <div className="pt-head">
        <h1>{quiz.title}</h1>
        <p>Results for {quiz.className}, {quiz.subject}</p>
      </div>

      <div className="pt-stats">
        <div className="pt-stat"><b>{attempts.length}</b><span>Submissions</span></div>
        <div className="pt-stat"><b>{avg}%</b><span>Average score</span></div>
        <div className="pt-stat"><b>{top}%</b><span>Highest score</span></div>
        <div className="pt-stat"><b>{started.length}</b><span>Started, not submitted</span></div>
      </div>

      <div className="pt-row pt-noprint" style={{ marginBottom: 16 }}>
        <a className="pt-btn" href={`/api/quizzes/${id}/export`}>Download CSV</a>
        <PrintButton />
        <Link className="pt-btn alt" href={`/portal/dashboard/quizzes/${id}`}>Edit quiz</Link>
      </div>

      {/* Shown only on the printed page */}
      <div className="pt-printonly pt-print-results">
        <h2>{quiz.title}</h2>
        <p>{quiz.className}, {quiz.subject}</p>
        <p>{attempts.length} submissions, average {avg}%, highest {top}%</p>
      </div>

      {rows.length === 0 ? (
        <div className="pt-card pt-empty"><p className="pt-muted">No student has started this quiz yet.</p></div>
      ) : (
        <div className="pt-table-wrap">
          <table className="pt-table">
            <thead>
              <tr>
                <th>Roll no</th><th>Student</th><th>Class</th><th>Score</th><th>Percent</th>
                <th className="pt-noprint">Tab switches</th>
                <th>Submitted</th>
                <th className="pt-noprint">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const x = row.done ? row.a : row.s;
                return (
                  <tr key={row.key}>
                    <td>{x.rollNo}</td>
                    <td>{x.studentName}</td>
                    <td>{x.className}</td>
                    {row.done ? (
                      <>
                        <td>{x.score} / {x.total}</td>
                        <td>{pct(x)}%</td>
                        <td className="pt-noprint">{x.tabSwitches || 0}</td>
                        <td>{when(x.createdAt)}</td>
                      </>
                    ) : (
                      <>
                        <td><span className="pt-badge late">Not submitted</span></td>
                        <td></td>
                        <td className="pt-noprint"></td>
                        <td>Started {when(x.startedAt)}</td>
                      </>
                    )}
                    <td className="pt-noprint">
                      <RetakeButton quizId={id} rollNo={x.rollNo} className={x.className} submitted={row.done} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
