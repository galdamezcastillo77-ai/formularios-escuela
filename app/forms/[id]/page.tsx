import { notFound, redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import type { FormRow, QuestionKeyRow, QuestionRow } from "@/types/database";
import { FormEditor } from "@/components/FormEditor";

interface FormEditPageProps {
  params: Promise<{ id: string }>;
}

export default async function FormEditPage({ params }: FormEditPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: form } = await supabase
    .from("forms")
    .select(
      "id, owner_id, institution_name, logo_url, logo_size, background_color, background_image_url, is_quiz, show_score, title, description, created_at"
    )
    .eq("id", id)
    .eq("owner_id", user.id)
    .single();

  if (!form) {
    notFound();
  }

  const { data: questions } = await supabase
    .from("questions")
    .select("id, form_id, type, label, options, required, position")
    .eq("form_id", id)
    .order("position", { ascending: true });

  const questionList = (questions as QuestionRow[] | null) ?? [];
  let questionKeys: QuestionKeyRow[] = [];

  if (questionList.length > 0) {
    const { data: keys } = await supabase
      .from("question_keys")
      .select("question_id, correct, points")
      .in(
        "question_id",
        questionList.map((q) => q.id)
      );
    questionKeys = (keys as QuestionKeyRow[] | null) ?? [];
  }

  return (
    <FormEditor
      initialForm={form as FormRow}
      initialQuestions={questionList}
      initialQuestionKeys={questionKeys}
      userId={user.id}
      userEmail={user.email ?? null}
    />
  );
}
