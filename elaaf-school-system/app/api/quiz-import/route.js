import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mammoth from "mammoth";
import { authOptions } from "@/lib/auth";
import { parseQuizHtml } from "@/lib/docxQuiz";

export const runtime = "nodejs";
const MAX_BYTES = 5 * 1024 * 1024;

// Reads a Word file and returns the questions found in it. Nothing is saved here:
// the teacher checks the questions in the quiz editor first.
export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Please sign in first" }, { status: 401 });

  let file;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return NextResponse.json({ error: "Could not read the upload" }, { status: 400 });
  }
  if (!file || typeof file === "string") return NextResponse.json({ error: "Choose a Word file" }, { status: 400 });
  if (!/\.docx$/i.test(file.name || "")) return NextResponse.json({ error: "Please upload a .docx file (Word 2007 or newer)" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "The file is too large. The limit is 5 MB." }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.slice(0, 2).toString() !== "PK") return NextResponse.json({ error: "This does not look like a valid .docx file" }, { status: 400 });

  try {
    const { value: html } = await mammoth.convertToHtml({ buffer });
    const result = parseQuizHtml(html);
    if (result.questions.length === 0) {
      return NextResponse.json({ error: "No questions were found. Check that the file follows the template: numbered questions, lettered options and an Answer line." }, { status: 422 });
    }
    return NextResponse.json(result);
  } catch (e) {
    console.error("Word import failed", e);
    return NextResponse.json({ error: "Could not read this Word file. Try saving it again as .docx." }, { status: 422 });
  }
}
