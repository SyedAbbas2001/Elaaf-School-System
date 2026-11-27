import mongoose from "mongoose";

// Stored notifications (things that happened). "To do" reminders are worked out on the fly and not stored.
const NotificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    key: { type: String, required: true }, // one record per thing, for example "submit:<quizId>"
    type: String, // submit | review
    title: String,
    body: String,
    href: String,
    count: { type: Number, default: 0 },
    readAt: Date,
  },
  { timestamps: true }
);
NotificationSchema.index({ user: 1, key: 1 }, { unique: true });
NotificationSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 }); // removed after about 3 months

export default mongoose.models.Notification || mongoose.model("Notification", NotificationSchema);
