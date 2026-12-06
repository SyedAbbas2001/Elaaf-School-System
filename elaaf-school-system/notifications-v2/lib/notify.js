import Notification from "@/lib/models/Notification";
import User from "@/lib/models/User";
import { fmtDate } from "@/lib/dates";

// A notification must never stop the real action from working, so errors are only logged.
const safe = async (label, fn) => {
  try {
    await fn();
  } catch (e) {
    console.error(`Could not store the ${label} notification`, e);
  }
};
const adminIds = async (exceptId) => {
  const admins = await User.find({ role: "admin", active: { $ne: false } }).select("_id").lean();
  return admins.map((a) => a._id).filter((id) => String(id) !== String(exceptId));
};

// A student submitted a quiz: the teacher who owns it is told who, and the score
export const notifySubmission = ({ quiz, studentName, rollNo, className, score, total }) =>
  safe("submission", () =>
    Notification.create({
      user: quiz.teacher,
      type: "submit",
      actor: studentName,
      text: `(${className}, roll ${rollNo}) submitted "${quiz.title}" and scored ${score}/${total}`,
      href: `/portal/dashboard/quizzes/${quiz._id}/results`,
    })
  );

// A teacher published a quiz: the admins are told which one
export const notifyPublished = (quiz, by) =>
  safe("publish", async () => {
    for (const id of await adminIds(by.id)) {
      await Notification.create({
        user: id,
        type: "publish",
        actor: by.name,
        text: `published the quiz "${quiz.title}" (${quiz.className}, ${quiz.subject})`,
        href: `/portal/dashboard/quizzes/${quiz._id}`,
      });
    }
  });

// A teacher added a diary entry: one notification per teacher per day, with a count that goes up
export const notifyDiaryAdded = (entry, by) =>
  safe("diary", async () => {
    for (const id of await adminIds(by.id)) {
      await Notification.findOneAndUpdate(
        { user: id, key: `diary:${by.id}:${entry.date}` },
        { $set: { type: "diary", actor: by.name, href: "/portal/dashboard/diary/all", date: entry.date, seenAt: null }, $inc: { count: 1 } },
        { upsert: true, setDefaultsOnInsert: false }
      );
    }
  });

// The admin reviewed a diary entry or left a remark on it
export const notifyReview = (entry, by) =>
  safe("review", async () => {
    if (String(entry.teacher) === String(by.id)) return;
    if (!entry.reviewed && !entry.adminRemark) return;
    const what = `${entry.className} ${entry.subject}, ${fmtDate(entry.date)}`;
    const remark = entry.adminRemark ? `: "${entry.adminRemark}"` : "";
    await Notification.findOneAndUpdate(
      { user: entry.teacher, key: `review:${entry._id}` },
      {
        $set: {
          type: "review",
          actor: by.name,
          text: entry.reviewed ? `reviewed your diary entry (${what})${remark}` : `left a remark on your diary entry (${what})${remark}`,
          href: "/portal/dashboard/diary",
          seenAt: null,
        },
      },
      { upsert: true, setDefaultsOnInsert: false }
    );
  });
