import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import Notification from "@/lib/models/Notification";

// Marks every stored notification of the signed-in user as read
export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Please sign in first" }, { status: 401 });
  await connectDB();
  await Notification.updateMany({ user: session.user.id, readAt: null }, { $set: { readAt: new Date(), count: 0 } });
  return NextResponse.json({ ok: true });
}
