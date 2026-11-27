import mongoose from "mongoose";

// One record per student per quiz, created the moment the student presses Start.
// It makes "started" count as an attempt, even if the student never submits.
const QuizStartSchema = new mongoose.Schema({
  quiz: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", index: true },
  rollNo: String,
  className: String,
  studentName: String,
  startedAt: Date,
  submitted: { type: Boolean, default: false },
});
QuizStartSchema.index({ quiz: 1, rollNo: 1, className: 1 });
QuizStartSchema.index({ startedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 400 }); // tidy up after about a year

export default mongoose.models.QuizStart || mongoose.model("QuizStart", QuizStartSchema);
