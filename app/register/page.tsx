import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { AuthForm } from "@/components/AuthForm";

export default async function RegisterPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  return <AuthForm mode="register" />;
}
