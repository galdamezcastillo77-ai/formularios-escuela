import type {
  AnswerValue,
  QuestionKeyRow,
  QuestionRow,
  QuestionType,
} from "@/types/database";

export function isGradableQuestionType(type: QuestionType): boolean {
  return (
    type === "multiple_choice" ||
    type === "checkboxes" ||
    type === "dropdown"
  );
}

export function formatScoreNumber(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return String(Number(value.toFixed(2)));
}

export function isAnswerCorrect(
  questionType: QuestionType,
  answer: AnswerValue | undefined,
  key: QuestionKeyRow
): boolean {
  if (!isGradableQuestionType(questionType)) return false;
  if (answer === null || answer === undefined) return false;

  if (questionType === "multiple_choice" || questionType === "dropdown") {
    return typeof answer === "string" && typeof key.correct === "string"
      ? answer === key.correct
      : false;
  }

  if (questionType === "checkboxes") {
    if (!Array.isArray(answer) || !Array.isArray(key.correct)) return false;
    const expected = new Set(key.correct.map(String));
    const actual = new Set(answer.map(String));
    if (expected.size === 0 || expected.size !== actual.size) return false;
    for (const item of expected) {
      if (!actual.has(item)) return false;
    }
    return true;
  }

  return false;
}

export function calculateResponseScore(
  questions: QuestionRow[],
  keyByQuestionId: Map<string, QuestionKeyRow>,
  answersByQuestionId: Map<string, AnswerValue> | undefined
): { earned: number; total: number } {
  let earned = 0;
  let total = 0;

  for (const question of questions) {
    if (!isGradableQuestionType(question.type)) continue;
    const key = keyByQuestionId.get(question.id);
    if (!key) continue;

    const points = Number(key.points ?? 1);
    const validPoints = Number.isFinite(points) && points >= 0 ? points : 0;
    total += validPoints;

    const answer = answersByQuestionId?.get(question.id);
    if (isAnswerCorrect(question.type, answer, key)) {
      earned += validPoints;
    }
  }

  return { earned, total };
}
