import mongoose from "mongoose";

// One notification per thing that happened, like a social feed.
const NotificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true }, // who receives it
    type: String, // submit | publish | diary | review
    actor: String, // who did it: the student, teacher or admin
    text: String, // what they did
    href: String,
    key: String, // only for notifications that are updated in place (diary entries of one teacher on one day)
    count: Number,
    date: String,
    seenAt: Date, // empty until the person opens the bell
  },
  { timestamps: true }
);
NotificationSchema.index({ user: 1, key: 1 }, { unique: true, partialFilterExpression: { key: { $type: "string" } } });
NotificationSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 }); // removed after about 3 months

// a new collection name on purpose: the first version of notifications used "notifications"
export default mongoose.models.Notification || mongoose.model("Notification", NotificationSchema, "notifications_v2");
