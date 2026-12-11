import { getTranslations } from "next-intl/server";
import { createClient } from "@/utils/supabase/server";
import type { FormRow, QuestionRow } from "@/types/database";
import { PublicFormClient } from "@/components/PublicFormClient";
import { LanguageSelector } from "@/components/LanguageSelector";

interface PublicFormPageProps {
  params: Promise<{ id: string }>;
}

export default async function PublicFormPage({ params }: PublicFormPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: form } = await supabase
    .from("forms")
    .select(
      "id, owner_id, institution_name, logo_url, logo_size, background_color, background_image_url, is_quiz, show_score, title, description, created_at"
    )
    .eq("id", id)
    .single();

  if (!form) {
    const t = await getTranslations("publicForm");
    return (
      <div className="flex min-h-screen flex-col px-4 py-8 sm:px-6">
        <div className="mx-auto mb-4 flex w-full max-w-xl justify-end">
          <LanguageSelector />
        </div>
        <main className="mx-auto w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="h-2.5 w-full bg-violet-600" />
          <div className="p-8 text-center">
            <h1 className="text-xl font-bold text-slate-900">
              {t("notFoundTitle")}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {t("notFoundDescription")}
            </p>
          </div>
        </main>
      </div>
    );
  }

  const { data: questions } = await supabase
    .from("questions")
    .select("id, form_id, type, label, options, required, position")
    .eq("form_id", id)
    .order("position", { ascending: true });

  return (
    <PublicFormClient
      form={form as FormRow}
      questions={(questions as QuestionRow[] | null) ?? []}
    />
  );
}
