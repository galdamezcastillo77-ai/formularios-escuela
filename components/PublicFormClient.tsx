"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Building2, CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import type {
  AnswerValue,
  FormRow,
  QuestionRow,
  SubmitResponseResult,
} from "@/types/database";
import {
  getPageBackgroundStyle,
  LOGO_SIZE_MAX_HEIGHT,
  normalizeLogoSize,
} from "@/utils/formAppearance";
import { formatScoreNumber } from "@/utils/quizGrading";
import { LanguageSelector } from "@/components/LanguageSelector";

interface PublicFormClientProps {
  form: FormRow;
  questions: QuestionRow[];
}

export function PublicFormClient({ form, questions }: PublicFormClientProps) {
  const t = useTranslations("publicForm");
  const tCommon = useTranslations("common");

  const sortedQuestions = [...questions].sort(
    (a, b) => a.position - b.position
  );

  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [quizResult, setQuizResult] = useState<{
    score: number;
    total: number;
  } | null>(null);

  function setSingleAnswer(questionId: string, value: string) {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    if (value.trim().length > 0) {
      setFieldErrors((prev) => ({ ...prev, [questionId]: false }));
    }
  }

  function toggleCheckboxAnswer(questionId: string, option: string) {
    setAnswers((prev) => {
      const current = Array.isArray(prev[questionId])
        ? (prev[questionId] as string[])
        : [];
      const exists = current.includes(option);
      const next = exists
        ? current.filter((item) => item !== option)
        : [...current, option];

      if (next.length > 0) {
        setFieldErrors((errPrev) => ({ ...errPrev, [questionId]: false }));
      }
      return { ...prev, [questionId]: next };
    });
  }

  function handleClearForm() {
    setAnswers({});
    setFieldErrors({});
    setSubmitError(null);
  }

  function isQuestionAnswered(question: QuestionRow): boolean {
    const val = answers[question.id];
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === "string") return val.trim().length > 0;
    return false;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    const nextErrors: Record<string, boolean> = {};
    let hasErrors = false;

    for (const q of sortedQuestions) {
      if (q.required && !isQuestionAnswered(q)) {
        nextErrors[q.id] = true;
        hasErrors = true;
      }
    }

    setFieldErrors(nextErrors);
    if (hasErrors) return;

    setIsSubmitting(true);
    const supabase = createClient();

    try {
      const pAnswers = sortedQuestions
        .map((q) => {
          const rawVal = answers[q.id];
          if (q.type === "checkboxes") {
            if (!Array.isArray(rawVal) || rawVal.length === 0) return null;
            return {
              question_id: q.id,
              value: rawVal,
            };
          }
          if (typeof rawVal !== "string") return null;
          if (q.type === "multiple_choice" || q.type === "dropdown") {
            if (rawVal.length === 0) return null;
            return {
              question_id: q.id,
              value: rawVal,
            };
          }
          const trimmed = rawVal.trim();
          if (trimmed.length === 0) return null;
          return {
            question_id: q.id,
            value: trimmed,
          };
        })
        .filter((row): row is NonNullable<typeof row> => row !== null);

      const { data, error: rpcError } = await supabase.rpc(
        "submit_response",
        {
          p_form_id: form.id,
          p_answers: pAnswers,
        }
      );

      if (rpcError) {
        setSubmitError(t("submitError"));
        return;
      }

      const rawResult = (
        Array.isArray(data) ? data[0] : data
      ) as SubmitResponseResult | null;

      if (
        rawResult &&
        rawResult.score !== null &&
        rawResult.score !== undefined &&
        rawResult.total !== null &&
        rawResult.total !== undefined
      ) {
        setQuizResult({
          score: Number(rawResult.score),
          total: Number(rawResult.total),
        });
      } else {
        setQuizResult(null);
      }

      setIsSubmitted(true);
    } catch {
      setSubmitError(t("submitError"));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleResetForAnother() {
    setAnswers({});
    setFieldErrors({});
    setSubmitError(null);
    setQuizResult(null);
    setIsSubmitted(false);
  }

  const logoSize = normalizeLogoSize(form.logo_size);
  const logoMaxHeight = LOGO_SIZE_MAX_HEIGHT[logoSize];
  const pageBackgroundStyle = getPageBackgroundStyle(
    form.background_color,
    form.background_image_url
  );

  return (
    <div
      className="flex min-h-screen flex-col px-4 py-6 sm:px-6 sm:py-10"
      style={pageBackgroundStyle}
    >
      <div className="mx-auto mb-4 flex w-full max-w-2xl justify-end">
        <LanguageSelector />
      </div>

      <main className="mx-auto w-full max-w-2xl flex-1 space-y-4">
        {/* Institution & Form Header Card */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="h-2.5 w-full bg-violet-600" />
          <div className="p-6 sm:p-8">
            {(form.logo_url || form.institution_name?.trim()) && (
              <div className="mb-5 flex flex-wrap items-center gap-4 border-b border-slate-100 pb-5">
                {form.logo_url ? (
                  <img
                    src={form.logo_url}
                    alt={form.institution_name || form.title}
                    style={{ maxHeight: `${logoMaxHeight}px` }}
                    className="w-auto max-w-full shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1.5"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                    <Building2 className="h-6 w-6" />
                  </div>
                )}
                {form.institution_name?.trim() && (
                  <p className="text-base font-semibold text-slate-800 sm:text-lg">
                    {form.institution_name}
                  </p>
                )}
              </div>
            )}

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {form.title}
            </h1>

            {form.description?.trim() && (
              <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                {form.description}
              </p>
            )}

            {!isSubmitted &&
              sortedQuestions.some((q) => q.required) && (
                <p className="mt-4 text-xs font-medium text-red-600">
                  {t("requiredLegend")}
                </p>
              )}
          </div>
        </section>

        {isSubmitted ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="mt-4 text-xl font-bold text-slate-900">
              {t("thankYouTitle")}
            </h2>
            <p className="mt-2 text-sm text-slate-600">{t("thankYouMessage")}</p>
            {quizResult && (
              <div className="mt-5 inline-flex items-center rounded-xl border border-violet-200 bg-violet-50 px-5 py-2.5 text-base font-bold text-violet-800">
                {t("yourScore", {
                  score: formatScoreNumber(quizResult.score),
                  total: formatScoreNumber(quizResult.total),
                })}
              </div>
            )}
            <button
              type="button"
              onClick={handleResetForAnother}
              className="mt-6 inline-flex items-center justify-center rounded-lg border border-violet-200 bg-violet-50 px-4 py-2 text-sm font-semibold text-violet-700 transition-colors hover:bg-violet-100"
            >
              {t("submitAnother")}
            </button>
          </section>
        ) : sortedQuestions.length === 0 ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 shadow-xs">
            {t("noQuestionsNotice")}
          </section>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {sortedQuestions.map((question) => {
              const hasError = Boolean(fieldErrors[question.id]);
              const currentValue = answers[question.id];
              const options = question.options ?? [];

              return (
                <section
                  key={question.id}
                  className={`rounded-2xl border bg-white p-6 shadow-xs transition-colors ${
                    hasError ? "border-red-400" : "border-slate-200"
                  }`}
                >
                  <div className="mb-4">
                    <h2 className="text-base font-medium text-slate-900">
                      {question.label}
                      {question.required && (
                        <span
                          className="ml-1 text-red-600"
                          aria-label={tCommon("required")}
                        >
                          *
                        </span>
                      )}
                    </h2>
                  </div>

                  {question.type === "short_text" && (
                    <input
                      type="text"
                      value={
                        typeof currentValue === "string" ? currentValue : ""
                      }
                      onChange={(e) =>
                        setSingleAnswer(question.id, e.target.value)
                      }
                      placeholder={t("shortTextPlaceholder")}
                      className="w-full max-w-md border-b border-slate-300 bg-transparent py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:outline-none"
                    />
                  )}

                  {question.type === "paragraph" && (
                    <textarea
                      rows={3}
                      value={
                        typeof currentValue === "string" ? currentValue : ""
                      }
                      onChange={(e) =>
                        setSingleAnswer(question.id, e.target.value)
                      }
                      placeholder={t("paragraphPlaceholder")}
                      className="w-full resize-y border-b border-slate-300 bg-transparent py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:outline-none"
                    />
                  )}

                  {question.type === "multiple_choice" && (
                    <div className="space-y-2.5">
                      {options.map((opt, idx) => (
                        <label
                          key={idx}
                          className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-sm text-slate-800 transition-colors hover:bg-slate-50"
                        >
                          <input
                            type="radio"
                            name={`q-${question.id}`}
                            value={opt}
                            checked={currentValue === opt}
                            onChange={() => setSingleAnswer(question.id, opt)}
                            className="h-4 w-4 accent-violet-600"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {question.type === "checkboxes" && (
                    <div className="space-y-2.5">
                      {options.map((opt, idx) => {
                        const checked =
                          Array.isArray(currentValue) &&
                          currentValue.includes(opt);
                        return (
                          <label
                            key={idx}
                            className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-sm text-slate-800 transition-colors hover:bg-slate-50"
                          >
                            <input
                              type="checkbox"
                              value={opt}
                              checked={checked}
                              onChange={() =>
                                toggleCheckboxAnswer(question.id, opt)
                              }
                              className="h-4 w-4 rounded accent-violet-600"
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {question.type === "dropdown" && (
                    <select
                      value={
                        typeof currentValue === "string" ? currentValue : ""
                      }
                      onChange={(e) =>
                        setSingleAnswer(question.id, e.target.value)
                      }
                      className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-600/20"
                    >
                      <option value="">{t("dropdownPlaceholder")}</option>
                      {options.map((opt, idx) => (
                        <option key={idx} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}

                  {hasError && (
                    <p className="mt-3 text-xs font-medium text-red-600">
                      {t("requiredFieldError")}
                    </p>
                  )}
                </section>
              );
            })}

            {submitError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {submitError}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSubmitting ? t("submitting") : t("submitButton")}
              </button>

              <button
                type="button"
                onClick={handleClearForm}
                className="rounded-lg bg-white/90 px-3.5 py-2 text-sm font-medium text-violet-700 shadow-xs backdrop-blur-xs transition-colors hover:bg-white"
              >
                {t("clearForm")}
              </button>
            </div>
          </form>
        )}
      </main>

      <footer className="mx-auto mt-10 flex w-full max-w-2xl justify-center">
        <span className="rounded-full bg-white/85 px-3.5 py-1 text-xs text-slate-600 shadow-2xs backdrop-blur-xs">
          {t("poweredBy")}
        </span>
      </footer>
    </div>
  );
}
