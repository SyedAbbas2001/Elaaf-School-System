import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import Notification from "@/lib/models/Notification";

// Called when the bell is opened or closed: everything that arrived so far counts as seen
export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Please sign in first" }, { status: 401 });
  await connectDB();
  // timestamps: false, so that marking as seen does not change the time shown for each notification
  await Notification.updateMany({ user: session.user.id, seenAt: null }, { $set: { seenAt: new Date() } }, { timestamps: false });
  return NextResponse.json({ ok: true });
}
