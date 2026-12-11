import type { CSSProperties } from "react";
import type { LogoSize } from "@/types/database";

export const DEFAULT_LOGO_SIZE: LogoSize = "medium";

export const LOGO_SIZES: readonly LogoSize[] = [
  "small",
  "medium",
  "large",
  "xlarge",
] as const;

export const LOGO_SIZE_MAX_HEIGHT: Record<LogoSize, number> = {
  small: 64,
  medium: 112,
  large: 160,
  xlarge: 220,
};

export const DEFAULT_BACKGROUND_COLOR = "#f0ebf8";

export const PRESET_BACKGROUND_COLORS: readonly string[] = [
  "#f0ebf8",
  "#e8f0fe",
  "#e6f4ea",
  "#fef7e0",
  "#fce8e6",
  "#e0f2fe",
  "#f1f5f9",
  "#1e293b",
];

export function normalizeLogoSize(value: string | null | undefined): LogoSize {
  if (
    value === "small" ||
    value === "medium" ||
    value === "large" ||
    value === "xlarge"
  ) {
    return value;
  }
  return DEFAULT_LOGO_SIZE;
}

export function getPageBackgroundStyle(
  backgroundColor?: string | null,
  backgroundImageUrl?: string | null
): CSSProperties {
  const color = backgroundColor?.trim() || DEFAULT_BACKGROUND_COLOR;

  if (backgroundImageUrl?.trim()) {
    return {
      backgroundColor: color,
      backgroundImage: `url("${backgroundImageUrl.trim()}")`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundAttachment: "fixed",
      backgroundRepeat: "no-repeat",
    };
  }

  return {
    backgroundColor: color,
  };
}
