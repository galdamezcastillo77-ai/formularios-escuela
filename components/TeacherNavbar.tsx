"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { FileText, LogOut } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { LanguageSelector } from "@/components/LanguageSelector";

interface TeacherNavbarProps {
  userEmail?: string | null;
}

export function TeacherNavbar({ userEmail }: TeacherNavbarProps) {
  const router = useRouter();
  const t = useTranslations("common");

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 text-slate-900 transition-opacity hover:opacity-85"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-600 text-white shadow-xs">
            <FileText className="h-5 w-5" />
          </span>
          <span className="text-base font-semibold tracking-tight sm:text-lg">
            {t("appName")}
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageSelector />
          {userEmail && (
            <span className="hidden max-w-[180px] truncate text-xs text-slate-500 md:inline">
              {userEmail}
            </span>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <LogOut className="h-4 w-4 text-slate-500" />
            <span className="hidden sm:inline">{t("signOut")}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
