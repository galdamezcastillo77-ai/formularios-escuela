"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Globe } from "lucide-react";
import { LOCALES, type Locale } from "@/i18n/config";
import { setLocaleAction } from "@/app/actions/locale";

export function LanguageSelector() {
  const router = useRouter();
  const locale = useLocale() as Locale;
  const tCommon = useTranslations("common");
  const tLanguages = useTranslations("languages");
  const [isPending, startTransition] = useTransition();

  function handleChange(nextLocale: Locale) {
    startTransition(async () => {
      await setLocaleAction(nextLocale);
      router.refresh();
    });
  }

  return (
    <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 shadow-xs">
      <Globe className="h-4 w-4 shrink-0 text-violet-600" aria-hidden="true" />
      <select
        aria-label={tCommon("language")}
        value={locale}
        disabled={isPending}
        onChange={(e) => handleChange(e.target.value as Locale)}
        className="cursor-pointer bg-transparent pr-1 text-sm font-medium text-slate-700 outline-none disabled:opacity-60"
      >
        {LOCALES.map((loc) => (
          <option key={loc} value={loc}>
            {tLanguages(loc)}
          </option>
        ))}
      </select>
    </div>
  );
}
