// Turns the text of a Word document into quiz questions.
// Supported layout (typed numbers and letters, or Word's own numbered lists; English or Urdu labels):
//   1. Question text
//   A. option   B. option   C. option   D. option
//   Answer: B
// The correct answer can also be given as an "Answer Key" list at the end, or by making the correct option bold.

const LETTERS = "ABCDEF";
const MAX_QUESTIONS = 100;
const MAX_OPTIONS = 4; // the quiz editor works with up to 4 options

const decode = (s) =>
  s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const clean = (s) => decode(s).replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").replace(/\s+/g, " ").trim();

// ---- Word (as simple HTML from mammoth) -> lines ----
// kind: "p" paragraph, "li1" item of a top level list, "li2" item of a nested list
export function htmlToLines(html) {
  const lines = [];
  let cur = null;
  let boldDepth = 0;
  const listStack = [];
  const flush = () => {
    if (cur) {
      const text = clean(cur.text);
      if (text) lines.push({ kind: cur.kind, text, bold: cur.chars > 0 && cur.boldChars >= cur.chars });
    }
    cur = null;
  };
  const begin = (kind) => {
    flush();
    cur = { kind, text: "", chars: 0, boldChars: 0 };
  };
  for (const part of html.split(/(<[^>]+>)/)) {
    if (!part) continue;
    if (part[0] === "<") {
      const m = /^<(\/?)([a-z0-9]+)/i.exec(part);
      if (!m) continue;
      const closing = m[1] === "/";
      const tag = m[2].toLowerCase();
      if (tag === "ol" || tag === "ul") {
        flush();
        closing ? listStack.pop() : listStack.push(1);
      } else if (tag === "li") {
        if (closing) flush();
        else begin(listStack.length >= 2 ? "li2" : "li1");
      } else if (tag === "p" || /^h[1-6]$/.test(tag)) {
        closing ? flush() : listStack.length === 0 && begin("p");
        if (!closing && listStack.length > 0 && !cur) begin(listStack.length >= 2 ? "li2" : "li1");
      } else if (tag === "br") {
        if (!closing) {
          const kind = cur ? cur.kind : "p";
          begin(kind);
        }
      } else if (tag === "strong" || tag === "b") {
        boldDepth += closing ? -1 : 1;
      } else if (tag === "tr" || tag === "table") {
        flush();
      }
    } else {
      if (!cur) begin(listStack.length >= 2 ? "li2" : listStack.length === 1 ? "li1" : "p");
      const t = decode(part);
      cur.text += t;
      const n = t.replace(/\s/g, "").length;
      cur.chars += n;
      if (boldDepth > 0) cur.boldChars += n;
    }
  }
  flush();
  return lines;
}

// Urdu option labels: الف ب ج د  (Latin A to F still work)
const URDU_LABELS = ["الف", "ب", "ج", "د"];
const DIGIT = "[0-9\\u0660-\\u0669\\u06f0-\\u06f9]"; // English, Arabic-Indic and Urdu digits
const LABEL = "(الف|[A-Fa-f\\u0628\\u062c\\u062f])"; // ب = \u0628, ج = \u062c, د = \u062f
const labelIndex = (l) => (URDU_LABELS.includes(l) ? URDU_LABELS.indexOf(l) : LETTERS.indexOf(l.toUpperCase()));
const toNumber = (d) => Number([...d].map((c) => { const n = c.charCodeAt(0); return n >= 0x6f0 ? n - 0x6f0 : n >= 0x660 ? n - 0x660 : c; }).join(""));

const ANSWER_LINE = new RegExp(`^(?:answer|ans|correct answer|correct option|right answer|key|\u062c\u0648\u0627\u0628|\u0635\u062d\u06cc\u062d \u062c\u0648\u0627\u0628|\u062f\u0631\u0633\u062a \u062c\u0648\u0627\u0628)\\s*(?:is)?\\s*[:\\-=\u06d4]\\s*\\(?${LABEL}\\)?(?:[\\s.)\u06d4\u060c]|$)`, "i");
const KEY_HEADING = new RegExp(`^(?:answer\\s*key|answers|answer\\s*sheet|key|\u062c\u0648\u0627\u0628\u0627\u062a|\u062c\u0648\u0627\u0628\u06cc \u06a9\u0644\u06cc\u062f|\u06a9\u0644\u06cc\u062f)\\s*[:\\-]?\\s*(.*)$`, "i");
const OPTION = new RegExp(`^\\(?${LABEL}\\s*[).:\\-\u06d4\u060c]\\s*(.+)$`);
const QUESTION = new RegExp(`^(?:Q(?:uestion)?\\s*\\.?\\s*|\u0633\u0648\u0627\u0644\\s*(?:\u0646\u0645\u0628\u0631)?\\s*)?(${DIGIT}{1,3})\\s*[).:\\-\u06d4]\\s*(.+)$`, "i");
const MARK = /(?:\s*[\u2713\u2714]\s*|\s*\(correct\)\s*|\s*\*\s*)$/i;

function readKey(text, key) {
  const re = new RegExp(`(${DIGIT}{1,3})\\s*[\\-.):=]?\\s*\\(?${LABEL}\\)?(?=[\\s,;.)\u06d4\u060c]|$)`, "g");
  for (const m of text.matchAll(re)) key[toNumber(m[1])] = m[2];
}

export function parseLines(lines) {
  const warnings = [];
  const questions = [];
  const key = {};
  let cur = null;
  let inKey = false;

  const finish = () => {
    if (!cur) return;
    const q = cur;
    cur = null;
    q.text = q.text.trim();
    if (!q.text || q.options.length === 0 && !q.number && !q.fromList) return; // a title or stray line, not a question
    if (q.options.length < 2) {
      warnings.push(`Skipped "${q.text.slice(0, 50)}": it needs at least 2 options.`);
      return;
    }
    if (q.options.length > MAX_OPTIONS) {
      warnings.push(`Question ${questions.length + 1} has more than ${MAX_OPTIONS} options, so only the first ${MAX_OPTIONS} were kept.`);
      q.options = q.options.slice(0, MAX_OPTIONS);
      q.bold = q.bold.slice(0, MAX_OPTIONS);
      q.marked = q.marked.slice(0, MAX_OPTIONS);
    }
    questions.push(q);
  };
  const startQuestion = (text, number) => {
    finish();
    cur = { text, number, options: [], bold: [], marked: [], answer: "" };
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.text;
    if (inKey) {
      readKey(t, key);
      continue;
    }
    const kh = KEY_HEADING.exec(t);
    if (kh && !ANSWER_LINE.test(t) && (!kh[1] || /^[0-9\u0660-\u0669\u06f0-\u06f9]/.test(kh[1]))) {
      finish();
      inKey = true;
      readKey(kh[1] || "", key);
      continue;
    }
    const ans = ANSWER_LINE.exec(t);
    if (ans && cur) {
      cur.answer = ans[1];
      continue;
    }
    // option
    if (cur && cur.options.length < 8) {
      const om = OPTION.exec(t);
      // list items right after a question typed as a paragraph are its options
      const asList = line.kind === "li2" || (line.kind === "li1" && !cur.fromList && cur.options.length < MAX_OPTIONS && (cur.options.length === 0 || cur.listOptions));
      let text = null;
      if (om && labelIndex(om[1]) === cur.options.length) text = om[2];
      else if (asList) text = t;
      if (text !== null) {
        if (asList && !om) cur.listOptions = true;
        let marked = false;
        if (MARK.test(text)) {
          marked = true;
          text = text.replace(MARK, "");
        }
        cur.options.push(clean(text));
        cur.bold.push(line.bold);
        cur.marked.push(marked);
        continue;
      }
    }
    // new question
    const qm = QUESTION.exec(t);
    if (qm) {
      startQuestion(qm[2], toNumber(qm[1]));
      continue;
    }
    if (line.kind === "li1") {
      startQuestion(t, 0);
      cur.fromList = true;
      continue;
    }
    // plain text after a question that is a Word numbered list item: each line is an option
    if (cur && cur.fromList && !cur.answer && cur.options.length < MAX_OPTIONS) {
      const next = lines[i + 1];
      const nextIsLetterA = next && (OPTION.exec(next.text) || [])[1] && labelIndex(OPTION.exec(next.text)[1]) === 0;
      if (cur.options.length > 0 || !nextIsLetterA) {
        cur.options.push(clean(t));
        cur.bold.push(line.bold);
        cur.marked.push(false);
        continue;
      }
    }
    // plain text: more of the question, more of the last option, or a new question without a number
    if (cur && cur.options.length === 0) cur.text += " " + t;
    else if (cur && cur.options.length === 1 && !cur.answer) cur.options[0] += " " + t;
    else startQuestion(t, 0);
  }
  finish();

  // work out the correct option of each question
  const out = [];
  let needAnswer = 0;
  questions.slice(0, MAX_QUESTIONS).forEach((q, i) => {
    const n = i + 1;
    let letter = q.answer || key[q.number || n] || "";
    let idx = letter ? labelIndex(letter) : -1;
    if (idx >= q.options.length) {
      warnings.push(`Question ${n}: the answer ${letter} is not one of its options.`);
      idx = -1;
    }
    if (idx < 0) {
      const marked = q.marked.map((m, k) => (m ? k : -1)).filter((k) => k >= 0);
      const bold = q.bold.map((b, k) => (b ? k : -1)).filter((k) => k >= 0);
      if (marked.length === 1) idx = marked[0];
      else if (bold.length === 1 && q.options.length > 1) idx = bold[0];
    }
    if (idx < 0) needAnswer++;
    out.push({ text: clean(q.text), options: q.options.map(clean), correctIndex: idx, marks: 1 });
  });
  if (questions.length > MAX_QUESTIONS) warnings.push(`Only the first ${MAX_QUESTIONS} questions were imported.`);
  return { questions: out, warnings, needAnswer };
}

export const parseQuizHtml = (html) => parseLines(htmlToLines(html));
