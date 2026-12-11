"use client";

import { useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardCheck,
  Copy,
  ExternalLink,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import type {
  FormRow,
  LogoSize,
  QuestionKeyRow,
  QuestionRow,
  QuestionType,
} from "@/types/database";
import {
  DEFAULT_BACKGROUND_COLOR,
  getPageBackgroundStyle,
  LOGO_SIZE_MAX_HEIGHT,
  LOGO_SIZES,
  normalizeLogoSize,
  PRESET_BACKGROUND_COLORS,
} from "@/utils/formAppearance";
import { isGradableQuestionType } from "@/utils/quizGrading";
import { TeacherNavbar } from "@/components/TeacherNavbar";

interface FormEditorProps {
  initialForm: FormRow;
  initialQuestions: QuestionRow[];
  initialQuestionKeys: QuestionKeyRow[];
  userId: string;
  userEmail: string | null;
}

interface EditorQuizKeyState {
  correctIndices: number[];
  points: string;
}

function buildInitialQuizKeys(
  questions: QuestionRow[],
  keys: QuestionKeyRow[]
): Record<string, EditorQuizKeyState> {
  const byId = new Map(keys.map((k) => [k.question_id, k]));
  const result: Record<string, EditorQuizKeyState> = {};

  for (const q of questions) {
    const existing = byId.get(q.id);
    if (!existing) continue;
    const options = q.options ?? [];
    let correctIndices: number[] = [];

    if (q.type === "multiple_choice" || q.type === "dropdown") {
      if (typeof existing.correct === "string") {
        const idx = options.indexOf(existing.correct);
        if (idx >= 0) correctIndices = [idx];
      }
    } else if (q.type === "checkboxes") {
      if (Array.isArray(existing.correct)) {
        correctIndices = options
          .map((opt, idx) => (existing.correct.includes(opt) ? idx : -1))
          .filter((idx) => idx >= 0);
      }
    }

    result[q.id] = {
      correctIndices,
      points: String(existing.points ?? 1),
    };
  }

  return result;
}

const QUESTION_TYPES: QuestionType[] = [
  "short_text",
  "paragraph",
  "multiple_choice",
  "checkboxes",
  "dropdown",
];

function typeNeedsOptions(type: QuestionType): boolean {
  return (
    type === "multiple_choice" ||
    type === "checkboxes" ||
    type === "dropdown"
  );
}

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
  "image/gif",
];
const ALLOWED_BACKGROUND_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function FormEditor({
  initialForm,
  initialQuestions,
  initialQuestionKeys,
  userId,
  userEmail,
}: FormEditorProps) {
  const t = useTranslations("editor");
  const tCommon = useTranslations("common");

  const [institutionName, setInstitutionName] = useState(
    initialForm.institution_name ?? ""
  );
  const [logoUrl, setLogoUrl] = useState<string | null>(initialForm.logo_url);
  const [logoSize, setLogoSize] = useState<LogoSize>(
    normalizeLogoSize(initialForm.logo_size)
  );
  const [backgroundColor, setBackgroundColor] = useState<string>(
    initialForm.background_color?.trim() || DEFAULT_BACKGROUND_COLOR
  );
  const [backgroundImageUrl, setBackgroundImageUrl] = useState<string | null>(
    initialForm.background_image_url ?? null
  );
  const [isQuiz, setIsQuiz] = useState<boolean>(Boolean(initialForm.is_quiz));
  const [showScore, setShowScore] = useState<boolean>(
    initialForm.show_score ?? true
  );
  const [title, setTitle] = useState(initialForm.title ?? "");
  const [description, setDescription] = useState(initialForm.description ?? "");
  const [questions, setQuestions] = useState<QuestionRow[]>(
    [...initialQuestions].sort((a, b) => a.position - b.position)
  );
  const [quizKeys, setQuizKeys] = useState<Record<string, EditorQuizKeyState>>(
    () => buildInitialQuizKeys(initialQuestions, initialQuestionKeys)
  );

  const persistedIdsRef = useRef<Set<string>>(
    new Set(initialQuestions.map((q) => q.id))
  );
  const persistedKeyIdsRef = useRef<Set<string>>(
    new Set(initialQuestionKeys.map((k) => k.question_id))
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);

  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<"saved" | "error" | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isUploadingBackground, setIsUploadingBackground] = useState(false);
  const [backgroundError, setBackgroundError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function markDirty() {
    setIsDirty(true);
    if (saveMessage === "saved") setSaveMessage(null);
  }

  async function uploadAssetToBucket(
    file: File,
    bucket: "logos" | "backgrounds",
    column: "logo_url" | "background_image_url"
  ): Promise<string | null> {
    const supabase = createClient();
    const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${userId}/${Date.now()}-${sanitizedName}`;

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(filePath, file, {
        cacheControl: "3600",
        upsert: true,
      });

    if (uploadError) {
      return null;
    }

    const { data: publicUrlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(filePath);

    const publicUrl = publicUrlData.publicUrl;

    await supabase
      .from("forms")
      .update({ [column]: publicUrl })
      .eq("id", initialForm.id)
      .eq("owner_id", userId);

    return publicUrl;
  }

  async function handleLogoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setLogoError(null);

    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      setLogoError(t("logoInvalidType"));
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setLogoError(t("logoTooLarge"));
      return;
    }

    setIsUploadingLogo(true);
    try {
      const publicUrl = await uploadAssetToBucket(file, "logos", "logo_url");
      if (!publicUrl) {
        setLogoError(t("logoUploadError"));
        return;
      }
      setLogoUrl(publicUrl);
    } catch {
      setLogoError(t("logoUploadError"));
    } finally {
      setIsUploadingLogo(false);
    }
  }

  async function handleRemoveLogo() {
    setLogoError(null);
    setLogoUrl(null);
    const supabase = createClient();
    await supabase
      .from("forms")
      .update({ logo_url: null })
      .eq("id", initialForm.id)
      .eq("owner_id", userId);
  }

  async function handleBackgroundImageChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setBackgroundError(null);

    if (!ALLOWED_BACKGROUND_TYPES.includes(file.type)) {
      setBackgroundError(t("backgroundImageInvalidType"));
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      setBackgroundError(t("backgroundImageTooLarge"));
      return;
    }

    setIsUploadingBackground(true);
    try {
      const publicUrl = await uploadAssetToBucket(
        file,
        "backgrounds",
        "background_image_url"
      );
      if (!publicUrl) {
        setBackgroundError(t("backgroundImageUploadError"));
        return;
      }
      setBackgroundImageUrl(publicUrl);
    } catch {
      setBackgroundError(t("backgroundImageUploadError"));
    } finally {
      setIsUploadingBackground(false);
    }
  }

  async function handleRemoveBackgroundImage() {
    setBackgroundError(null);
    setBackgroundImageUrl(null);
    const supabase = createClient();
    await supabase
      .from("forms")
      .update({ background_image_url: null })
      .eq("id", initialForm.id)
      .eq("owner_id", userId);
  }

  function handleAddQuestion() {
    const newQuestion: QuestionRow = {
      id: crypto.randomUUID(),
      form_id: initialForm.id,
      type: "short_text",
      label: "",
      options: null,
      required: false,
      position: questions.length,
    };
    setQuestions((prev) => [...prev, newQuestion]);
    markDirty();
  }

  function handleUpdateQuestion(
    questionId: string,
    patch: Partial<QuestionRow>
  ) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== questionId) return q;
        const nextType = patch.type ?? q.type;
        let nextOptions = patch.options !== undefined ? patch.options : q.options;

        if (patch.type) {
          if (typeNeedsOptions(nextType)) {
            if (!nextOptions || nextOptions.length === 0) {
              nextOptions = [
                t("defaultOptionLabel", { number: 1 }),
                t("defaultOptionLabel", { number: 2 }),
              ];
            }
          } else {
            nextOptions = null;
          }
        }

        return {
          ...q,
          ...patch,
          options: nextOptions,
        };
      })
    );

    if (patch.type) {
      setQuizKeys((prev) => {
        const existing = prev[questionId];
        if (!existing) return prev;
        if (!isGradableQuestionType(patch.type!)) {
          return {
            ...prev,
            [questionId]: { ...existing, correctIndices: [] },
          };
        }
        if (patch.type !== "checkboxes" && existing.correctIndices.length > 1) {
          return {
            ...prev,
            [questionId]: {
              ...existing,
              correctIndices: existing.correctIndices.slice(0, 1),
            },
          };
        }
        return prev;
      });
    }

    markDirty();
  }

  function handleDeleteQuestion(questionId: string) {
    setQuestions((prev) =>
      prev
        .filter((q) => q.id !== questionId)
        .map((q, idx) => ({ ...q, position: idx }))
    );
    setQuizKeys((prev) => {
      if (!prev[questionId]) return prev;
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
    markDirty();
  }

  function handleMoveQuestion(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next.map((q, idx) => ({ ...q, position: idx }));
    });
    markDirty();
  }

  function handleAddOption(questionId: string) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== questionId) return q;
        const current = q.options ?? [];
        return {
          ...q,
          options: [
            ...current,
            t("defaultOptionLabel", { number: current.length + 1 }),
          ],
        };
      })
    );
    markDirty();
  }

  function handleUpdateOption(
    questionId: string,
    optionIndex: number,
    value: string
  ) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== questionId) return q;
        const nextOptions = [...(q.options ?? [])];
        nextOptions[optionIndex] = value;
        return { ...q, options: nextOptions };
      })
    );
    markDirty();
  }

  function handleRemoveOption(questionId: string, optionIndex: number) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== questionId) return q;
        const current = q.options ?? [];
        if (current.length <= 1) return q;
        return {
          ...q,
          options: current.filter((_, idx) => idx !== optionIndex),
        };
      })
    );
    setQuizKeys((prev) => {
      const existing = prev[questionId];
      if (!existing) return prev;
      const nextIndices = existing.correctIndices
        .filter((idx) => idx !== optionIndex)
        .map((idx) => (idx > optionIndex ? idx - 1 : idx));
      return {
        ...prev,
        [questionId]: { ...existing, correctIndices: nextIndices },
      };
    });
    markDirty();
  }

  function handleToggleCorrectOption(question: QuestionRow, optionIndex: number) {
    setQuizKeys((prev) => {
      const existing = prev[question.id] ?? { correctIndices: [], points: "1" };
      let nextIndices: number[];

      if (question.type === "checkboxes") {
        const exists = existing.correctIndices.includes(optionIndex);
        nextIndices = exists
          ? existing.correctIndices.filter((idx) => idx !== optionIndex)
          : [...existing.correctIndices, optionIndex].sort((a, b) => a - b);
      } else {
        nextIndices =
          existing.correctIndices[0] === optionIndex ? [] : [optionIndex];
      }

      return {
        ...prev,
        [question.id]: {
          ...existing,
          correctIndices: nextIndices,
        },
      };
    });
    markDirty();
  }

  function handleChangeQuestionPoints(questionId: string, points: string) {
    setQuizKeys((prev) => {
      const existing = prev[questionId] ?? { correctIndices: [], points: "1" };
      return {
        ...prev,
        [questionId]: { ...existing, points },
      };
    });
    markDirty();
  }

  async function handleSave() {
    setIsSaving(true);
    setSaveMessage(null);
    const supabase = createClient();

    try {
      const { error: formError } = await supabase
        .from("forms")
        .update({
          institution_name: institutionName.trim(),
          logo_url: logoUrl,
          logo_size: logoSize,
          background_color: backgroundColor,
          background_image_url: backgroundImageUrl,
          is_quiz: isQuiz,
          show_score: showScore,
          title: title.trim() || t("formTitlePlaceholder"),
          description: description.trim(),
        })
        .eq("id", initialForm.id)
        .eq("owner_id", userId);

      if (formError) {
        setSaveMessage("error");
        return;
      }

      const currentIds = new Set(questions.map((q) => q.id));
      const removedIds = Array.from(persistedIdsRef.current).filter(
        (id) => !currentIds.has(id)
      );

      if (removedIds.length > 0) {
        await supabase
          .from("question_keys")
          .delete()
          .in("question_id", removedIds);

        const { error: deleteErr } = await supabase
          .from("questions")
          .delete()
          .in("id", removedIds);

        if (deleteErr) {
          await supabase.from("answers").delete().in("question_id", removedIds);
          const { error: retryDeleteErr } = await supabase
            .from("questions")
            .delete()
            .in("id", removedIds);
          if (retryDeleteErr) {
            setSaveMessage("error");
            return;
          }
        }
      }

      const rowsToUpsert = questions.map((q, idx) => ({
        id: q.id,
        form_id: initialForm.id,
        type: q.type,
        label: q.label.trim() || t("defaultQuestionLabel"),
        options: typeNeedsOptions(q.type)
          ? (q.options ?? []).map(
              (opt, oIdx) =>
                opt.trim() || t("defaultOptionLabel", { number: oIdx + 1 })
            )
          : null,
        required: q.required,
        position: idx,
      }));

      if (rowsToUpsert.length > 0) {
        const { error: upsertErr } = await supabase
          .from("questions")
          .upsert(rowsToUpsert, { onConflict: "id" });

        if (upsertErr) {
          setSaveMessage("error");
          return;
        }
      }

      // Sync question_keys after questions are persisted
      const keysToUpsert: QuestionKeyRow[] = [];
      const rowOptionsMap = new Map(
        rowsToUpsert.map((row) => [row.id, row.options ?? []])
      );

      for (const q of questions) {
        if (!isGradableQuestionType(q.type)) continue;
        const keyState = quizKeys[q.id];
        if (!keyState || keyState.correctIndices.length === 0) continue;

        const trimmedOptions = rowOptionsMap.get(q.id) ?? [];
        const validIndices = keyState.correctIndices.filter(
          (idx) => idx >= 0 && idx < trimmedOptions.length
        );
        if (validIndices.length === 0) continue;

        const parsedPoints = Number(keyState.points);
        const points =
          Number.isFinite(parsedPoints) && parsedPoints >= 0 ? parsedPoints : 1;

        const correct =
          q.type === "checkboxes"
            ? validIndices.map((idx) => trimmedOptions[idx])
            : trimmedOptions[validIndices[0]];

        keysToUpsert.push({
          question_id: q.id,
          correct,
          points,
        });
      }

      const upsertedKeyIds = new Set(keysToUpsert.map((k) => k.question_id));
      const keyIdsToDelete = Array.from(persistedKeyIdsRef.current).filter(
        (id) => currentIds.has(id) && !upsertedKeyIds.has(id)
      );

      if (keyIdsToDelete.length > 0) {
        const { error: deleteKeysErr } = await supabase
          .from("question_keys")
          .delete()
          .in("question_id", keyIdsToDelete);

        if (deleteKeysErr) {
          setSaveMessage("error");
          return;
        }
      }

      if (keysToUpsert.length > 0) {
        const { error: upsertKeysErr } = await supabase
          .from("question_keys")
          .upsert(keysToUpsert, { onConflict: "question_id" });

        if (upsertKeysErr) {
          setSaveMessage("error");
          return;
        }
      }

      persistedIdsRef.current = currentIds;
      persistedKeyIdsRef.current = upsertedKeyIds;
      setIsDirty(false);
      setSaveMessage("saved");
    } catch {
      setSaveMessage("error");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCopyLink() {
    const publicUrl = `${window.location.origin}/f/${initialForm.id}`;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <div
      className="flex min-h-screen flex-col"
      style={getPageBackgroundStyle(backgroundColor, backgroundImageUrl)}
    >
      <TeacherNavbar userEmail={userEmail} />

      {/* Editor Sub-header */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t("backToDashboard")}</span>
            </Link>

            <nav className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 text-sm">
              <span className="rounded-md bg-white px-3 py-1 font-semibold text-violet-700 shadow-2xs">
                {t("tabQuestions")}
              </span>
              <Link
                href={`/forms/${initialForm.id}/responses`}
                className="inline-flex items-center gap-1.5 rounded-md px-3 py-1 font-medium text-slate-600 transition-colors hover:text-slate-900"
              >
                <BarChart3 className="h-3.5 w-3.5" />
                {t("tabResponses")}
              </Link>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">
              {saveMessage === "error" ? (
                <span className="font-medium text-red-600">{t("saveError")}</span>
              ) : isDirty ? (
                t("unsavedChanges")
              ) : saveMessage === "saved" ? (
                <span className="font-medium text-emerald-600">
                  {t("allChangesSaved")}
                </span>
              ) : null}
            </span>

            <Link
              href={`/f/${initialForm.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <ExternalLink className="h-4 w-4 text-slate-500" />
              <span className="hidden sm:inline">{t("openPublicLink")}</span>
            </Link>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-sm font-medium text-violet-700 transition-colors hover:bg-violet-100"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copied ? t("linkCopied") : t("copyLink")}</span>
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-4 py-1.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-violet-700 disabled:opacity-60"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{isSaving ? t("savingChanges") : t("saveChanges")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Canvas */}
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-8 sm:px-6">
        {/* Institution Header Card */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="h-2.5 w-full bg-violet-600" />
          <div className="p-6">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-violet-700">
              {t("headerSectionTitle")}
            </h2>

            <div className="mt-4 space-y-6">
              <div>
                <label
                  htmlFor="institutionName"
                  className="block text-sm font-medium text-slate-700"
                >
                  {t("institutionNameLabel")}
                </label>
                <input
                  id="institutionName"
                  type="text"
                  value={institutionName}
                  onChange={(e) => {
                    setInstitutionName(e.target.value);
                    markDirty();
                  }}
                  placeholder={t("institutionNamePlaceholder")}
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-600/20"
                />
              </div>

              <div className="grid gap-6 md:grid-cols-[1fr_auto] md:items-start">
                <div className="space-y-4">
                  <div>
                    <span className="block text-sm font-medium text-slate-700">
                      {t("logoLabel")}
                    </span>
                    <div className="mt-2 flex flex-wrap items-center gap-2.5">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
                        onChange={handleLogoChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={isUploadingLogo}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
                      >
                        {isUploadingLogo ? (
                          <Loader2 className="h-4 w-4 animate-spin text-violet-600" />
                        ) : (
                          <ImagePlus className="h-4 w-4 text-violet-600" />
                        )}
                        {isUploadingLogo
                          ? t("uploadingLogo")
                          : logoUrl
                            ? t("changeLogo")
                            : t("uploadLogo")}
                      </button>

                      {logoUrl && (
                        <button
                          type="button"
                          onClick={handleRemoveLogo}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100"
                        >
                          <X className="h-4 w-4" />
                          {t("removeLogo")}
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">
                      {t("logoHint")}
                    </p>
                    {logoError && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {logoError}
                      </p>
                    )}
                  </div>

                  {/* Logo Size Selector */}
                  <div>
                    <span className="block text-sm font-medium text-slate-700">
                      {t("logoSizeLabel")}
                    </span>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {LOGO_SIZES.map((sizeOption) => {
                        const isSelected = logoSize === sizeOption;
                        return (
                          <button
                            key={sizeOption}
                            type="button"
                            onClick={() => {
                              setLogoSize(sizeOption);
                              markDirty();
                            }}
                            className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                              isSelected
                                ? "border-violet-600 bg-violet-50 text-violet-700 shadow-2xs"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            {t(`logoSizes.${sizeOption}`)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Enlarged Logo Preview Box */}
                <div className="flex min-h-[168px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4 md:min-w-[260px]">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt={t("logoPreviewAlt")}
                      style={{ maxHeight: `${LOGO_SIZE_MAX_HEIGHT[logoSize]}px` }}
                      className="w-auto max-w-full rounded-lg bg-white object-contain p-2 shadow-2xs"
                    />
                  ) : (
                    <div className="flex h-28 w-28 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-slate-300">
                      <Building2 className="h-10 w-10" />
                    </div>
                  )}
                  <span className="mt-2.5 text-xs font-medium text-slate-500">
                    {tCommon("preview")} ({LOGO_SIZE_MAX_HEIGHT[logoSize]} px)
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Page Background Customization Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-violet-700">
            {t("backgroundSectionTitle")}
          </h2>

          <div className="mt-4 grid gap-6 md:grid-cols-2">
            {/* Colors: Presets + Custom Picker */}
            <div className="space-y-4">
              <div>
                <span className="block text-sm font-medium text-slate-700">
                  {t("backgroundPresetsLabel")}
                </span>
                <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                  {PRESET_BACKGROUND_COLORS.map((hex) => {
                    const isSelected =
                      backgroundColor.toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => {
                          setBackgroundColor(hex);
                          markDirty();
                        }}
                        aria-label={t("backgroundColorOptionLabel", {
                          color: hex,
                        })}
                        title={hex}
                        style={{ backgroundColor: hex }}
                        className={`flex h-9 w-9 items-center justify-center rounded-full border transition-transform hover:scale-105 ${
                          isSelected
                            ? "border-violet-600 ring-2 ring-violet-600/35 ring-offset-2"
                            : "border-slate-300"
                        }`}
                      >
                        {isSelected && (
                          <Check
                            className={`h-4 w-4 ${
                              hex.toLowerCase() === "#1e293b"
                                ? "text-white"
                                : "text-slate-800"
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="backgroundColorPicker"
                  className="block text-sm font-medium text-slate-700"
                >
                  {t("backgroundCustomColorLabel")}
                </label>
                <div className="mt-2 flex items-center gap-3">
                  <input
                    id="backgroundColorPicker"
                    type="color"
                    value={backgroundColor}
                    onChange={(e) => {
                      setBackgroundColor(e.target.value);
                      markDirty();
                    }}
                    className="h-10 w-14 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
                  />
                  <span className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-medium text-slate-700">
                    {backgroundColor.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            {/* Background Image Upload */}
            <div className="space-y-3">
              <span className="block text-sm font-medium text-slate-700">
                {t("backgroundImageLabel")}
              </span>

              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  ref={bgFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleBackgroundImageChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isUploadingBackground}
                  onClick={() => bgFileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
                >
                  {isUploadingBackground ? (
                    <Loader2 className="h-4 w-4 animate-spin text-violet-600" />
                  ) : (
                    <ImagePlus className="h-4 w-4 text-violet-600" />
                  )}
                  {isUploadingBackground
                    ? t("uploadingBackgroundImage")
                    : backgroundImageUrl
                      ? t("changeBackgroundImage")
                      : t("uploadBackgroundImage")}
                </button>

                {backgroundImageUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveBackgroundImage}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100"
                  >
                    <X className="h-4 w-4" />
                    {t("removeBackgroundImage")}
                  </button>
                )}
              </div>

              <p className="text-xs text-slate-500">
                {t("backgroundImageHint")}
              </p>

              {backgroundError && (
                <p className="text-xs font-medium text-red-600">
                  {backgroundError}
                </p>
              )}

              {backgroundImageUrl && (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  <img
                    src={backgroundImageUrl}
                    alt={t("backgroundImagePreviewAlt")}
                    className="h-28 w-full object-cover"
                  />
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Quiz Mode Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold uppercase tracking-wide text-violet-700">
                  {t("quizSectionTitle")}
                </h2>
                <p className="mt-0.5 text-sm font-medium text-slate-900">
                  {t("convertToQuiz")}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {t("convertToQuizHint")}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={isQuiz}
              aria-label={t("convertToQuiz")}
              onClick={() => {
                setIsQuiz((prev) => !prev);
                markDirty();
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                isQuiz ? "bg-violet-600" : "bg-slate-300"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                  isQuiz ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          {isQuiz && (
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
              <span className="text-sm font-medium text-slate-700">
                {t("showScoreToStudent")}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={showScore}
                aria-label={t("showScoreToStudent")}
                onClick={() => {
                  setShowScore((prev) => !prev);
                  markDirty();
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  showScore ? "bg-violet-600" : "bg-slate-300"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                    showScore ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          )}
        </section>

        {/* Form Title & Description Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="space-y-4">
            <div>
              <label htmlFor="formTitle" className="sr-only">
                {t("formTitleLabel")}
              </label>
              <input
                id="formTitle"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  markDirty();
                }}
                placeholder={t("formTitlePlaceholder")}
                className="w-full border-b-2 border-slate-200 pb-2 text-2xl font-bold text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:outline-none sm:text-3xl"
              />
            </div>

            <div>
              <label htmlFor="formDescription" className="sr-only">
                {t("formDescriptionLabel")}
              </label>
              <textarea
                id="formDescription"
                rows={2}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  markDirty();
                }}
                placeholder={t("formDescriptionPlaceholder")}
                className="w-full resize-y border-b border-slate-200 pb-2 text-sm text-slate-700 placeholder:text-slate-400 focus:border-violet-600 focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Questions Section */}
        <section className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white/95 px-5 py-3.5 shadow-xs backdrop-blur-xs">
            <h2 className="text-base font-semibold text-slate-800">
              {t("questionsSectionTitle")} ({questions.length})
            </h2>
            <button
              type="button"
              onClick={handleAddQuestion}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-violet-700"
            >
              <Plus className="h-4 w-4" />
              {t("addQuestion")}
            </button>
          </div>

          {questions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              {t("noQuestions")}
            </div>
          ) : (
            <div className="space-y-4">
              {questions.map((question, index) => {
                const keyState = quizKeys[question.id] ?? {
                  correctIndices: [],
                  points: "1",
                };
                const isGradable = isGradableQuestionType(question.type);

                return (
                <article
                  key={question.id}
                  className="rounded-2xl border border-slate-200 border-l-4 border-l-violet-500 bg-white p-5 shadow-xs transition-shadow focus-within:shadow-md"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    <div className="flex-1">
                      <span className="mb-1.5 block text-xs font-medium text-slate-400">
                        {t("questionNumber", { number: index + 1 })}
                      </span>
                      <input
                        type="text"
                        value={question.label}
                        onChange={(e) =>
                          handleUpdateQuestion(question.id, {
                            label: e.target.value,
                          })
                        }
                        placeholder={t("questionLabelPlaceholder")}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-violet-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-600/20"
                      />
                    </div>

                    <div className="sm:w-52">
                      <label className="mb-1.5 block text-xs font-medium text-slate-400">
                        {t("questionTypeLabel")}
                      </label>
                      <select
                        value={question.type}
                        onChange={(e) =>
                          handleUpdateQuestion(question.id, {
                            type: e.target.value as QuestionType,
                          })
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-600/20"
                      >
                        {QUESTION_TYPES.map((qType) => (
                          <option key={qType} value={qType}>
                            {t(`questionTypes.${qType}`)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Type-specific preview / options editor */}
                  <div className="mt-4">
                    {question.type === "short_text" && (
                      <div className="space-y-1.5">
                        <div className="w-full max-w-sm border-b border-dotted border-slate-300 py-1.5 text-sm text-slate-400">
                          {t("shortTextPreview")}
                        </div>
                        {isQuiz && (
                          <p className="text-xs text-slate-400">
                            {t("notGradedNotice")}
                          </p>
                        )}
                      </div>
                    )}

                    {question.type === "paragraph" && (
                      <div className="space-y-1.5">
                        <div className="w-full border-b border-dotted border-slate-300 py-2 text-sm text-slate-400">
                          {t("paragraphPreview")}
                        </div>
                        {isQuiz && (
                          <p className="text-xs text-slate-400">
                            {t("notGradedNotice")}
                          </p>
                        )}
                      </div>
                    )}

                    {typeNeedsOptions(question.type) && (
                      <div className="space-y-2.5">
                        {(question.options ?? []).map((option, optIdx) => {
                          const isCorrectOption =
                            isQuiz &&
                            keyState.correctIndices.includes(optIdx);

                          return (
                            <div
                              key={optIdx}
                              className={`flex items-center gap-2.5 rounded-lg px-2 py-1 transition-colors ${
                                isCorrectOption
                                  ? "bg-emerald-50/80 ring-1 ring-emerald-200"
                                  : ""
                              }`}
                            >
                              {question.type === "multiple_choice" && (
                                <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                              )}
                              {question.type === "checkboxes" && (
                                <Square className="h-4 w-4 shrink-0 text-slate-400" />
                              )}
                              {question.type === "dropdown" && (
                                <span className="flex h-5 w-5 shrink-0 items-center justify-center text-xs font-medium text-slate-400">
                                  {optIdx + 1}.
                                </span>
                              )}

                              <input
                                type="text"
                                value={option}
                                onChange={(e) =>
                                  handleUpdateOption(
                                    question.id,
                                    optIdx,
                                    e.target.value
                                  )
                                }
                                placeholder={t("optionPlaceholder", {
                                  number: optIdx + 1,
                                })}
                                className="flex-1 border-b border-slate-200 bg-transparent py-1 text-sm text-slate-800 placeholder:text-slate-400 focus:border-violet-600 focus:outline-none"
                              />

                              {isQuiz && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleCorrectOption(question, optIdx)
                                  }
                                  title={t("markCorrectOption")}
                                  aria-label={t("markCorrectOption")}
                                  aria-pressed={isCorrectOption}
                                  className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors ${
                                    isCorrectOption
                                      ? "border-emerald-500 bg-emerald-600 text-white"
                                      : "border-slate-200 bg-white text-slate-500 hover:border-emerald-400 hover:text-emerald-700"
                                  }`}
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  {isCorrectOption && (
                                    <span className="hidden sm:inline">
                                      {t("correctOptionBadge")}
                                    </span>
                                  )}
                                </button>
                              )}

                              {(question.options?.length ?? 0) > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRemoveOption(question.id, optIdx)
                                  }
                                  title={t("removeOption")}
                                  aria-label={t("removeOption")}
                                  className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => handleAddOption(question.id)}
                          className="mt-1 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-violet-700 transition-colors hover:bg-violet-50"
                        >
                          {question.type === "dropdown" ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <Plus className="h-3.5 w-3.5" />
                          )}
                          {t("addOption")}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Question Footer Controls */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => handleMoveQuestion(index, -1)}
                        title={t("moveUp")}
                        aria-label={t("moveUp")}
                        className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={index === questions.length - 1}
                        onClick={() => handleMoveQuestion(index, 1)}
                        title={t("moveDown")}
                        aria-label={t("moveDown")}
                        className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(question.id)}
                        title={t("deleteQuestion")}
                        aria-label={t("deleteQuestion")}
                        className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-4">
                      {isQuiz && isGradable && (
                        <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                          <span>{t("pointsLabel")}</span>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={keyState.points}
                            onChange={(e) =>
                              handleChangeQuestionPoints(
                                question.id,
                                e.target.value
                              )
                            }
                            className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-center text-sm font-semibold text-slate-800 focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-600/20"
                          />
                        </label>
                      )}

                      <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
                        <span>{t("requiredToggle")}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={question.required}
                          onClick={() =>
                            handleUpdateQuestion(question.id, {
                              required: !question.required,
                            })
                          }
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                            question.required ? "bg-violet-600" : "bg-slate-300"
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                              question.required
                                ? "translate-x-6"
                                : "translate-x-1"
                            }`}
                          />
                        </button>
                      </label>
                    </div>
                  </div>
                </article>
                );
              })}
            </div>
          )}

          {questions.length > 0 && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleAddQuestion}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-5 py-2.5 text-sm font-semibold text-violet-700 shadow-xs transition-colors hover:bg-violet-50"
              >
                <Plus className="h-4 w-4" />
                {t("addQuestion")}
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
