"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RetakeButton({ quizId, rollNo, className, submitted }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function allow() {
    const ask = submitted
      ? "Delete this student's attempt and result? They will be able to take the quiz again."
      : "Let this student start the quiz again?";
    if (!confirm(ask)) return;
    setBusy(true);
    const res = await fetch(`/api/quizzes/${quizId}/retake`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rollNo, className }),
    });
    setBusy(false);
    if (res.ok) router.refresh();
    else alert("Could not allow a retake. Please try again.");
  }

  return (
    <button type="button" className={`pt-btn ${submitted ? "danger" : "alt"}`} style={{ padding: "5px 12px", fontSize: ".82rem" }} disabled={busy} onClick={allow}>
      {submitted ? "Delete attempt" : "Allow retake"}
    </button>
  );
}
