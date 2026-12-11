"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  BarChart3,
  Building2,
  Check,
  Copy,
  FileText,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import type { FormRow } from "@/types/database";
import { TeacherNavbar } from "@/components/TeacherNavbar";

interface DashboardClientProps {
  initialForms: FormRow[];
  responseCounts: Record<string, number>;
  userId: string;
  userEmail: string | null;
}

export function DashboardClient({
  initialForms,
  responseCounts,
  userId,
  userEmail,
}: DashboardClientProps) {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("dashboard");
  const tCommon = useTranslations("common");

  const [forms, setForms] = useState<FormRow[]>(initialForms);
  const [isCreating, setIsCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [formToDelete, setFormToDelete] = useState<FormRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleCreateForm() {
    setIsCreating(true);
    setErrorMessage(null);
    const supabase = createClient();

    try {
      const { data, error } = await supabase
        .from("forms")
        .insert({
          owner_id: userId,
          institution_name: "",
          logo_url: null,
          logo_size: "medium",
          background_color: "#f0ebf8",
          background_image_url: null,
          is_quiz: false,
          show_score: true,
          title: t("untitledForm"),
          description: "",
        })
        .select("id")
        .single();

      if (error || !data) {
        setErrorMessage(tCommon("errorGeneric"));
        setIsCreating(false);
        return;
      }

      router.push(`/forms/${data.id}`);
    } catch {
      setErrorMessage(tCommon("errorGeneric"));
      setIsCreating(false);
    }
  }

  async function handleCopyLink(formId: string) {
    const url = `${window.location.origin}/f/${formId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(formId);
      setTimeout(() => {
        setCopiedId((prev) => (prev === formId ? null : prev));
      }, 2000);
    } catch {
      setErrorMessage(tCommon("errorGeneric"));
    }
  }

  async function handleConfirmDelete() {
    if (!formToDelete) return;
    setIsDeleting(true);
    setErrorMessage(null);
    const supabase = createClient();

    try {
      const { error } = await supabase
        .from("forms")
        .delete()
        .eq("id", formToDelete.id)
        .eq("owner_id", userId);

      if (error) {
        // Fallback cleanup if foreign keys are not set to ON DELETE CASCADE
        const { data: respRows } = await supabase
          .from("responses")
          .select("id")
          .eq("form_id", formToDelete.id);
        const respIds = (respRows ?? []).map((r) => r.id);
        if (respIds.length > 0) {
          await supabase.from("answers").delete().in("response_id", respIds);
          await supabase.from("responses").delete().eq("form_id", formToDelete.id);
        }
        await supabase.from("questions").delete().eq("form_id", formToDelete.id);
        const { error: retryError } = await supabase
          .from("forms")
          .delete()
          .eq("id", formToDelete.id)
          .eq("owner_id", userId);

        if (retryError) {
          setErrorMessage(tCommon("errorGeneric"));
          return;
        }
      }

      setForms((prev) => prev.filter((item) => item.id !== formToDelete.id));
      setFormToDelete(null);
      router.refresh();
    } catch {
      setErrorMessage(tCommon("errorGeneric"));
    } finally {
      setIsDeleting(false);
    }
  }

  function formatDate(dateString: string) {
    try {
      return new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "short",
        day: "numeric",
      }).format(new Date(dateString));
    } catch {
      return dateString;
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <TeacherNavbar userEmail={userEmail} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {t("title")}
            </h1>
            <p className="mt-1 text-sm text-slate-600">{t("subtitle")}</p>
          </div>

          <button
            type="button"
            onClick={handleCreateForm}
            disabled={isCreating}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isCreating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            {isCreating ? t("creatingForm") : t("newForm")}
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {errorMessage}
          </div>
        )}

        {forms.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-xs">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
              <FileText className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">
              {t("emptyTitle")}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
              {t("emptyDescription")}
            </p>
            <button
              type="button"
              onClick={handleCreateForm}
              disabled={isCreating}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-violet-700 disabled:opacity-60"
            >
              {isCreating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {isCreating ? t("creatingForm") : t("emptyAction")}
            </button>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {forms.map((form) => {
              const count = responseCounts[form.id] ?? 0;
              const displayTitle = form.title?.trim() || t("untitledForm");
              const isCopied = copiedId === form.id;

              return (
                <article
                  key={form.id}
                  className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-shadow hover:shadow-md"
                >
                  <div className="h-2 w-full bg-violet-600" />
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-3">
                      {form.logo_url ? (
                        <img
                          src={form.logo_url}
                          alt={form.institution_name || displayTitle}
                          className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
                          <Building2 className="h-5 w-5" />
                        </div>
                      )}
                      <span className="truncate text-xs font-medium text-slate-500">
                        {form.institution_name?.trim() || t("noInstitution")}
                      </span>
                    </div>

                    <Link
                      href={`/forms/${form.id}`}
                      className="mt-4 line-clamp-2 text-lg font-semibold text-slate-900 hover:text-violet-700"
                    >
                      {displayTitle}
                    </Link>

                    {form.description && (
                      <p className="mt-1.5 line-clamp-2 text-sm text-slate-500">
                        {form.description}
                      </p>
                    )}

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-5 text-xs text-slate-500">
                      <span className="inline-flex items-center rounded-full bg-violet-50 px-2.5 py-1 font-medium text-violet-700">
                        {t("responsesCount", { count })}
                      </span>
                      <span>
                        {t("createdAt", { date: formatDate(form.created_at) })}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 border-t border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-600">
                    <Link
                      href={`/forms/${form.id}`}
                      className="flex items-center justify-center gap-1.5 py-2.5 transition-colors hover:bg-white hover:text-violet-700"
                      title={t("editForm")}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{t("editForm")}</span>
                    </Link>
                    <Link
                      href={`/forms/${form.id}/responses`}
                      className="flex items-center justify-center gap-1.5 border-l border-slate-100 py-2.5 transition-colors hover:bg-white hover:text-violet-700"
                      title={t("viewResponses")}
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">
                        {t("viewResponses")}
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleCopyLink(form.id)}
                      className="flex items-center justify-center gap-1.5 border-l border-slate-100 py-2.5 transition-colors hover:bg-white hover:text-violet-700"
                      title={t("copyPublicLink")}
                    >
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span className="hidden sm:inline">
                        {isCopied ? tCommon("copied") : t("copyPublicLink")}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormToDelete(form)}
                      className="flex items-center justify-center gap-1.5 border-l border-slate-100 py-2.5 text-red-600 transition-colors hover:bg-red-50"
                      title={t("deleteForm")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{t("deleteForm")}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {formToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">
              {t("deleteConfirmTitle")}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {t("deleteConfirmMessage", {
                title: formToDelete.title?.trim() || t("untitledForm"),
              })}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setFormToDelete(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {tCommon("cancel")}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isDeleting ? t("deleting") : t("deleteForm")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
