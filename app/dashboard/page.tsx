import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import type { FormRow } from "@/types/database";
import { DashboardClient } from "@/components/DashboardClient";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: forms } = await supabase
    .from("forms")
    .select(
      "id, owner_id, institution_name, logo_url, logo_size, background_color, background_image_url, is_quiz, show_score, title, description, created_at"
    )
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });

  const formList: FormRow[] = (forms as FormRow[] | null) ?? [];
  const responseCounts: Record<string, number> = {};

  if (formList.length > 0) {
    const formIds = formList.map((f) => f.id);
    const { data: responseRows } = await supabase
      .from("responses")
      .select("form_id")
      .in("form_id", formIds);

    for (const row of responseRows ?? []) {
      responseCounts[row.form_id] = (responseCounts[row.form_id] ?? 0) + 1;
    }
  }

  return (
    <DashboardClient
      initialForms={formList}
      responseCounts={responseCounts}
      userId={user.id}
      userEmail={user.email ?? null}
    />
  );
}
