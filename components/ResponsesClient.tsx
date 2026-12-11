"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowLeft,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Inbox,
} from "lucide-react";
import type {
  AnswerRow,
  AnswerValue,
  FormRow,
  QuestionKeyRow,
  QuestionRow,
  ResponseRow,
} from "@/types/database";
import {
  calculateResponseScore,
  formatScoreNumber,
} from "@/utils/quizGrading";
import { TeacherNavbar } from "@/components/TeacherNavbar";

interface ResponsesClientProps {
  form: FormRow;
  questions: QuestionRow[];
  questionKeys: QuestionKeyRow[];
  responses: ResponseRow[];
  answers: AnswerRow[];
  userEmail: string | null;
}

function formatAnswerValue(value: AnswerValue | undefined): string {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "string") return value;
  return String(value);
}

function escapeCsvCell(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function ResponsesClient({
  form,
  questions,
  questionKeys,
  responses,
  answers,
  userEmail,
}: ResponsesClientProps) {
  const locale = useLocale();
  const t = useTranslations("responses");
  const tEditor = useTranslations("editor");

  const sortedQuestions = [...questions].sort(
    (a, b) => a.position - b.position
  );

  const keyByQuestionId = new Map(
    questionKeys.map((k) => [k.question_id, k])
  );
  const showScoreColumn = Boolean(form.is_quiz || questionKeys.length > 0);

  function getScoreLabel(
    respAnswers: Map<string, AnswerValue> | undefined
  ): string {
    const { earned, total } = calculateResponseScore(
      sortedQuestions,
      keyByQuestionId,
      respAnswers
    );
    return `${formatScoreNumber(earned)} / ${formatScoreNumber(total)}`;
  }

  // Map response_id -> question_id -> AnswerValue
  const answerMap = new Map<string, Map<string, AnswerValue>>();
  for (const ans of answers) {
    let byQuestion = answerMap.get(ans.response_id);
    if (!byQuestion) {
      byQuestion = new Map<string, AnswerValue>();
      answerMap.set(ans.response_id, byQuestion);
    }
    byQuestion.set(ans.question_id, ans.value);
  }

  function formatDateTime(dateString: string) {
    try {
      return new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(dateString));
    } catch {
      return dateString;
    }
  }

  function handleExportCsv() {
    const headers = [
      t("submittedAt"),
      ...(showScoreColumn ? [t("scoreColumn")] : []),
      ...sortedQuestions.map((q) => q.label),
    ];

    const rows = responses.map((resp) => {
      const respAnswers = answerMap.get(resp.id);
      return [
        formatDateTime(resp.created_at),
        ...(showScoreColumn ? [getScoreLabel(respAnswers)] : []),
        ...sortedQuestions.map((q) =>
          formatAnswerValue(respAnswers?.get(q.id))
        ),
      ];
    });

    const csvLines = [headers, ...rows].map((row) =>
      row.map((cell) => escapeCsvCell(cell)).join(",")
    );

    const csvContent = "\uFEFF" + csvLines.join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const safeTitle = (form.title || "form")
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "");

    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeTitle || "form"}-responses.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <TeacherNavbar userEmail={userEmail} />

      {/* Sub-header */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href={`/forms/${form.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t("backToEditor")}</span>
            </Link>

            <nav className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-sm">
              <Link
                href={`/forms/${form.id}`}
                className="rounded-md px-3 py-1 font-medium text-slate-600 transition-colors hover:text-slate-900"
              >
                {tEditor("tabQuestions")}
              </Link>
              <span className="rounded-md bg-white px-3 py-1 font-semibold text-violet-700 shadow-2xs">
                {tEditor("tabResponses")}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={`/f/${form.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <ExternalLink className="h-4 w-4 text-slate-500" />
              <span className="hidden sm:inline">
                {tEditor("openPublicLink")}
              </span>
            </Link>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={responses.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-1.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {t("exportCsv")}
            </button>
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {/* Summary Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="h-2 w-full bg-violet-600" />
          <div className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              {form.institution_name?.trim() && (
                <p className="text-xs font-semibold uppercase tracking-wide text-violet-700">
                  {form.institution_name}
                </p>
              )}
              <h1 className="mt-1 text-2xl font-bold text-slate-900">
                {form.title}
              </h1>
            </div>

            <div className="inline-flex items-center gap-2 self-start rounded-xl bg-violet-50 px-4 py-2 text-sm font-semibold text-violet-700 sm:self-auto">
              <FileSpreadsheet className="h-4 w-4" />
              {t("totalResponses", { count: responses.length })}
            </div>
          </div>
        </div>

        {/* Responses Table or Empty State */}
        {responses.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
              <Inbox className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">
              {t("noResponsesTitle")}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              {t("noResponsesDescription")}
            </p>
          </div>
        ) : (
          <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      #
                    </th>
                    <th className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      {t("submittedAt")}
                    </th>
                    {showScoreColumn && (
                      <th className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-violet-700">
                        {t("scoreColumn")}
                      </th>
                    )}
                    {sortedQuestions.map((question) => (
                      <th
                        key={question.id}
                        className="min-w-[180px] px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-600"
                      >
                        {question.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {responses.map((resp, idx) => {
                    const respAnswers = answerMap.get(resp.id);
                    return (
                      <tr
                        key={resp.id}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-500">
                          {responses.length - idx}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                          {formatDateTime(resp.created_at)}
                        </td>
                        {showScoreColumn && (
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span className="inline-flex items-center rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700">
                              {getScoreLabel(respAnswers)}
                            </span>
                          </td>
                        )}
                        {sortedQuestions.map((question) => {
                          const formatted = formatAnswerValue(
                            respAnswers?.get(question.id)
                          );
                          return (
                            <td
                              key={question.id}
                              className="max-w-xs whitespace-pre-wrap break-words px-4 py-3.5 text-slate-800"
                            >
                              {formatted || (
                                <span className="text-slate-400">
                                  {t("noAnswer")}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
