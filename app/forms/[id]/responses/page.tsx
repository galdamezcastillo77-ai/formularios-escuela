import { notFound, redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import type {
  AnswerRow,
  FormRow,
  QuestionKeyRow,
  QuestionRow,
  ResponseRow,
} from "@/types/database";
import { ResponsesClient } from "@/components/ResponsesClient";

interface ResponsesPageProps {
  params: Promise<{ id: string }>;
}

export default async function ResponsesPage({ params }: ResponsesPageProps) {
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

  const [{ data: questions }, { data: responses }] = await Promise.all([
    supabase
      .from("questions")
      .select("id, form_id, type, label, options, required, position")
      .eq("form_id", id)
      .order("position", { ascending: true }),
    supabase
      .from("responses")
      .select("id, form_id, created_at")
      .eq("form_id", id)
      .order("created_at", { ascending: false }),
  ]);

  const questionList: QuestionRow[] =
    (questions as QuestionRow[] | null) ?? [];
  const responseList: ResponseRow[] =
    (responses as ResponseRow[] | null) ?? [];
  let answerList: AnswerRow[] = [];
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

  if (responseList.length > 0) {
    const responseIds = responseList.map((r) => r.id);
    const { data: answers } = await supabase
      .from("answers")
      .select("id, response_id, question_id, value")
      .in("response_id", responseIds);
    answerList = (answers as AnswerRow[] | null) ?? [];
  }

  return (
    <ResponsesClient
      form={form as FormRow}
      questions={questionList}
      questionKeys={questionKeys}
      responses={responseList}
      answers={answerList}
      userEmail={user.email ?? null}
    />
  );
}
