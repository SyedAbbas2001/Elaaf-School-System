"use client";
import { useRef, useState } from "react";

// "Import from Word": reads a .docx on the server and hands the questions to the quiz editor.
// Nothing is saved until the teacher checks the questions and presses Save changes.
export default function WordImport({ onImport }) {
  const input = useRef(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [done, setDone] = useState("");

  function close() {
    setOpen(false);
    setError("");
    setResult(null);
    if (input.current) input.current.value = "";
  }

  async function upload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    setResult(null);
    setDone("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/quiz-import", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.error || "Could not read this file.");
      else setResult(data);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function add() {
    onImport(result.questions);
    setDone(`${result.questions.length} questions were added below.${result.needAnswer ? ` Choose the correct answer for the ${result.needAnswer} marked in red, then press Save changes.` : " Check them, then press Save changes."}`);
    close();
  }

  return (
    <div className="pt-card" style={{ marginBottom: 16 }}>
      <div className="pt-row" style={{ justifyContent: "space-between" }}>
        <strong>Import questions from a Word file</strong>
        {!open && <button type="button" className="pt-btn alt" onClick={() => setOpen(true)}>Import from Word</button>}
      </div>
      {done && <p className="pt-ok" role="status">{done}</p>}

      {open && (
        <div style={{ marginTop: 12 }}>
          <p className="pt-hint" style={{ marginBottom: 10 }}>
            Use a .docx file with numbered questions, lettered options (A, B, C, D) and an Answer line, as in the template.{" "}
            <a href="/quiz-template.docx" download style={{ color: "var(--crimson)", fontWeight: 600, textDecoration: "underline" }}>Download the Word template</a>
            {" or "}
            <a href="/quiz-template-urdu.docx" download style={{ color: "var(--crimson)", fontWeight: 600, textDecoration: "underline" }}>the Urdu template</a>
          </p>
          <input ref={input} type="file" accept=".docx" onChange={upload} disabled={busy} aria-label="Choose a Word file" style={{ padding: 8 }} />
          {busy && <p className="pt-muted" style={{ marginTop: 8 }}>Reading the file...</p>}
          {error && <p className="pt-error" role="alert">{error}</p>}

          {result && (
            <div style={{ marginTop: 12 }}>
              <p className="pt-ok" style={{ margin: "0 0 6px" }}>
                Found {result.questions.length} {result.questions.length === 1 ? "question" : "questions"}.
                {result.needAnswer > 0 && ` ${result.needAnswer} ${result.needAnswer === 1 ? "has" : "have"} no answer yet.`}
              </p>
              {result.warnings.length > 0 && (
                <ul className="pt-hint" style={{ margin: "0 0 10px 18px" }}>
                  {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              )}
              <div className="pt-row">
                <button type="button" className="pt-btn" onClick={add}>Add {result.questions.length} to this quiz</button>
                <button type="button" className="pt-btn alt" onClick={close}>Cancel</button>
              </div>
            </div>
          )}
          {!result && <div style={{ marginTop: 10 }}><button type="button" className="pt-btn alt" onClick={close}>Close</button></div>}
        </div>
      )}
    </div>
  );
}
