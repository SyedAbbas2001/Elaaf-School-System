import Notification from "@/lib/models/Notification";
import { fmtDate } from "@/lib/dates";

// A notification must never stop the real action from working, so errors are only logged.

// A student submitted a quiz: one notification per quiz, with a running count
export async function notifySubmission(quiz) {
  try {
    await Notification.findOneAndUpdate(
      { user: quiz.teacher, key: `submit:${quiz._id}` },
      { $set: { type: "submit", body: quiz.title, href: `/portal/dashboard/quizzes/${quiz._id}/results`, readAt: null }, $inc: { count: 1 } },
      { upsert: true }
    );
  } catch (e) {
    console.error("Could not store the submission notification", e);
  }
}

// The admin reviewed a diary entry or left a remark on it
export async function notifyReview(entry, byUserId) {
  try {
    if (String(entry.teacher) === String(byUserId)) return;
    if (!entry.reviewed && !entry.adminRemark) return;
    const what = `${entry.className} ${entry.subject}, ${fmtDate(entry.date)}`;
    await Notification.findOneAndUpdate(
      { user: entry.teacher, key: `review:${entry._id}` },
      {
        $set: {
          type: "review",
          title: entry.reviewed ? "Your diary entry was reviewed" : "The admin left a remark on your diary",
          body: entry.adminRemark ? `${what}: ${entry.adminRemark}` : what,
          href: "/portal/dashboard/diary",
          readAt: null,
        },
      },
      { upsert: true }
    );
  } catch (e) {
    console.error("Could not store the review notification", e);
  }
}
