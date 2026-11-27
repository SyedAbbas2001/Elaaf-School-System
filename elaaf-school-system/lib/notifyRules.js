const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Reminders for a teacher, from facts about today
export function teacherTodos({ hour, schoolDay, diaryToday, quizzesToday, quizzesOverdue }) {
  const items = [];
  if (quizzesOverdue > 0) {
    items.push({ id: "t-overdue", tone: "late", title: `${plural(quizzesOverdue, "quiz is", "quizzes are")} overdue`, body: "Publish them as soon as you can.", href: "/portal/dashboard/schedule" });
  }
  if (quizzesToday > 0) {
    items.push({ id: "t-quiz", tone: "todo", title: `${plural(quizzesToday, "quiz", "quizzes")} to publish today`, body: "See the quiz schedule.", href: "/portal/dashboard/schedule" });
  }
  if (schoolDay && hour >= 12 && !diaryToday) {
    items.push({ id: "t-diary", tone: "todo", title: "Today's diary is empty", body: "Add what you taught and the homework you gave.", href: "/portal/dashboard/diary" });
  }
  return items;
}

// Reminders for an admin
export function adminTodos({ hour, schoolDay, missingDiary, awaitingReview, unpublished, totalToday, unassigned }) {
  const items = [];
  if (schoolDay && hour >= 12 && missingDiary > 0) {
    items.push({ id: "a-diary", tone: "todo", title: `${plural(missingDiary, "teacher has", "teachers have")} not added today's diary`, body: "Open all diaries.", href: "/portal/dashboard/diary/all" });
  }
  if (awaitingReview > 0) {
    items.push({ id: "a-review", tone: "info", title: `${plural(awaitingReview, "diary entry is", "diary entries are")} waiting for review`, body: "Review them in All diaries.", href: "/portal/dashboard/diary/all" });
  }
  if (totalToday > 0 && unpublished > 0) {
    items.push({ id: "a-quiz", tone: "todo", title: `${unpublished} of ${totalToday} quizzes for today are not published yet`, body: "Open the schedule board.", href: "/portal/dashboard/schedule" });
  }
  if (unassigned > 0) {
    items.push({ id: "a-assign", tone: "late", title: `${plural(unassigned, "quiz has", "quizzes have")} no teacher today`, body: "Assign teachers in Schedule setup.", href: "/portal/dashboard/schedule/setup" });
  }
  return items;
}
