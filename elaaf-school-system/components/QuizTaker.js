"use client";
import { useEffect, useRef, useState } from "react";
import "@/app/portal/portal.css";

const LETTERS = ["A", "B", "C", "D", "E", "F"];
const URDU_LETTERS = ["الف", "ب", "ج", "د", "ہ", "و"];
// true when the text is written in Urdu, Arabic or another right-to-left script
const isRtl = (s) => /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(s || "");
const CONFETTI_AT = 80; // percent needed to celebrate
const EXCELLENT_AT = 90; // percent needed for "Excellent work!"
const MAX_SWITCHES = 3; // quiz auto-submits when the student leaves the page this many times

export default function QuizTaker({ code, quiz }) {
  const [step, setStep] = useState("info"); // info | quiz | done
  const [info, setInfo] = useState({ studentName: "", rollNo: "", className: quiz.className });
  const [questions, setQuestions] = useState([]); // arrive from the server only after Start
  const [answers, setAnswers] = useState([]);
  const [left, setLeft] = useState(quiz.timeLimitMin * 60);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [warn, setWarn] = useState(false);
  const [forced, setForced] = useState(false);
  const submitted = useRef(false);
  const latest = useRef();
  const switchesRef = useRef(0);
  const lastHit = useRef(0);

  async function submit() {
    if (submitted.current) return;
    submitted.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/quiz/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, ...info, answers, tabSwitches: switchesRef.current }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        submitted.current = false;
        setError(data.error || "Your answers could not be submitted. Please try again.");
        return;
      }
      setResult(data);
      setStep("done");
      window.scrollTo({ top: 0 });
    } catch {
      submitted.current = false;
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  latest.current = submit;

  useEffect(() => {
    if (step !== "quiz" || !quiz.timeLimitMin) return;
    const t = setInterval(() => setLeft((l) => l - 1), 1000);
    return () => clearInterval(t);
  }, [step, quiz.timeLimitMin]);

  useEffect(() => {
    if (step === "quiz" && quiz.timeLimitMin && left <= 0) latest.current();
  }, [left, step, quiz.timeLimitMin]);

  // leaving the page counts as an attempt, so ask before the page is closed or refreshed
  useEffect(() => {
    if (step !== "quiz") return;
    const onUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [step]);

  // tab switching: warn, and submit automatically after MAX_SWITCHES
  useEffect(() => {
    if (step !== "quiz") return;
    function hit() {
      if (submitted.current) return;
      const now = Date.now();
      if (now - lastHit.current < 1000) return; // blur and visibilitychange often fire together
      lastHit.current = now;
      switchesRef.current += 1;
      if (switchesRef.current >= MAX_SWITCHES) {
        setForced(true);
        latest.current();
      } else {
        setWarn(true);
      }
    }
    const onVis = () => {
      if (document.hidden) hit();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", hit);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", hit);
    };
  }, [step]);

  // confetti for a high score
  useEffect(() => {
    if (step !== "done" || !result || !result.total) return;
    if ((result.score / result.total) * 100 < CONFETTI_AT) return;
    let stopped = false;
    import("canvas-confetti").then(({ default: confetti }) => {
      if (stopped) return;
      const end = Date.now() + 1800;
      const colors = ["#C2151D", "#d4a843", "#0d1b3e", "#16a34a"];
      (function frame() {
        confetti({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors, disableForReducedMotion: true });
        confetti({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors, disableForReducedMotion: true });
        if (Date.now() < end && !stopped) requestAnimationFrame(frame);
      })();
    });
    return () => {
      stopped = true;
    };
  }, [step, result]);

  // Start counts as the attempt. The questions come from the server only after this succeeds.
  async function start(e) {
    e.preventDefault();
    if (!info.studentName.trim() || !info.rollNo.trim()) return setError("Enter your name and roll number.");
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/quiz/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, ...info }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setError(data.error || "Something went wrong. Please try again.");
      setQuestions(data.questions);
      setAnswers(Array(data.questions.length).fill(null));
      setLeft(quiz.timeLimitMin * 60);
      setStep("quiz");
      window.scrollTo({ top: 0 });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const answered = answers.filter((a) => a !== null).length;
  const total = step === "info" ? quiz.questionCount : questions.length;
  const mm = String(Math.max(0, Math.floor(left / 60))).padStart(2, "0");
  const ss = String(Math.max(0, left % 60)).padStart(2, "0");
  const percent = result && result.total ? Math.round((result.score / result.total) * 100) : 0;

  return (
    <div className="pt-quiz">
      <header className="pt-hero">
        <div className="pt-wrap">
          <p className="pt-school">Elaaf School</p>
          <h1>{quiz.title}</h1>
          <span className="pt-chip">{quiz.className}</span>
          <span className="pt-chip">{quiz.subject}</span>
          <span className="pt-chip">{total} questions</span>
          {quiz.timeLimitMin > 0 && <span className="pt-chip">{quiz.timeLimitMin} minutes</span>}
        </div>
      </header>

      <div className="pt-sheet">
        {step === "info" && (
          <form className="pt-card" onSubmit={start}>
            <h2 style={{ marginBottom: 14 }}>Your details</h2>
            <div className="pt-field">
              <label htmlFor="n">Full name</label>
              <input id="n" value={info.studentName} onChange={(e) => setInfo({ ...info, studentName: e.target.value })} autoComplete="name" required />
            </div>
            <div className="pt-field">
              <label htmlFor="r">Roll number</label>
              <input id="r" value={info.rollNo} onChange={(e) => setInfo({ ...info, rollNo: e.target.value })} required />
            </div>
            <p className="pt-notice">
              The quiz can be taken only once. When you press Start it counts as your attempt, even if you leave without submitting.
            </p>
            {error && <p className="pt-error" role="alert">{error}</p>}
            <button className="pt-btn" disabled={busy}>{busy ? "Starting..." : "Start quiz"}</button>
          </form>
        )}

        {step === "quiz" && (
          <>
            <div className="pt-bar">
              <span className="pt-count">{answered} of {total} answered</span>
              <div className="pt-track" aria-hidden="true"><div className="pt-fill" style={{ width: `${(answered / total) * 100}%` }} /></div>
              {quiz.timeLimitMin > 0 && <span className={`pt-timer ${left <= 60 ? "low" : ""}`} role="timer">{mm}:{ss}</span>}
            </div>

            {questions.map((q, i) => {
              const rtl = isRtl(q.text); // Urdu questions are laid out from right to left
              return (
                <div className="pt-card" key={i} dir={rtl ? "rtl" : "ltr"} role="radiogroup" aria-label={`Question ${i + 1}`} style={{ margin: "0 0 14px" }}>
                  <p className="pt-qtext">
                    <span>{i + 1}.</span>
                    <span style={{ flex: 1 }}>{q.text}</span>
                  </p>
                  {q.options.map((o, k) => (
                    <label className="pt-choice" key={k}>
                      <input type="radio" name={`q${i}`} checked={answers[i] === k} onChange={() => setAnswers(answers.map((a, j) => (j === i ? k : a)))} />
                      <span style={{ flex: 1 }}><strong>{rtl ? URDU_LETTERS[k] : LETTERS[k]}.</strong> {o}</span>
                    </label>
                  ))}
                </div>
              );
            })}

            {error && <p className="pt-error" role="alert">{error}</p>}
            {answered < total && <p className="pt-hint" style={{ marginBottom: 10 }}>{total - answered} question(s) are still unanswered.</p>}
            <button className="pt-btn" disabled={busy} onClick={submit}>{busy ? "Submitting..." : "Submit answers"}</button>
          </>
        )}

        {step === "done" && result && (
          <div className="pt-card pt-done">
            <h2>Answers submitted, {info.studentName}</h2>
            {forced && <p className="pt-error">Your quiz was submitted automatically because you left the page too many times.</p>}
            {percent >= EXCELLENT_AT ? (
              <p className="pt-ok" style={{ fontSize: "1.1rem" }}>Excellent work!</p>
            ) : percent >= CONFETTI_AT ? (
              <p className="pt-ok" style={{ fontSize: "1.1rem" }}>Good work!</p>
            ) : null}
            <div className="pt-score">{result.score} / {result.total}</div>
            <p className="pt-muted">{percent}% correct. Your teacher can now see your result.</p>
          </div>
        )}
      </div>

      {warn && step === "quiz" && (
        <div className="pt-overlay" role="alertdialog" aria-modal="true" aria-labelledby="warn-title">
          <div className="pt-modal">
            <h2 id="warn-title">You left the quiz page</h2>
            <p>
              Warning {switchesRef.current} of {MAX_SWITCHES}. If you leave the page {MAX_SWITCHES} times, your quiz is submitted automatically. Your timer is still running.
            </p>
            <button className="pt-btn" onClick={() => setWarn(false)}>Return to quiz</button>
          </div>
        </div>
      )}
    </div>
  );
}
