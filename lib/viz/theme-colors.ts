export type ThemeColors = {
  page: string;
  surface: string;
  textPrimary: string;
  textSecondary: string;
  gridline: string;
  baseline: string;
  accent: string;
  series2: string;
  border: string;
};

const VAR_NAMES: Record<keyof ThemeColors, string> = {
  page: "--color-page",
  surface: "--color-surface",
  textPrimary: "--color-text-primary",
  textSecondary: "--color-text-secondary",
  gridline: "--color-gridline",
  baseline: "--color-baseline",
  accent: "--color-accent",
  series2: "--color-series-2",
  border: "--color-border",
};

/** Client-only: reads the current theme's colors from the CSS custom
 * properties in app/globals.css, which already flip with the OS setting. */
export function readThemeColors(): ThemeColors {
  const style = getComputedStyle(document.documentElement);
  const entries = Object.entries(VAR_NAMES) as [keyof ThemeColors, string][];
  const result = {} as ThemeColors;
  for (const [key, varName] of entries) {
    result[key] = style.getPropertyValue(varName).trim();
  }
  return result;
}

/** Calls `onChange` once now and again whenever the OS color scheme flips. */
export function watchThemeColors(onChange: (colors: ThemeColors) => void): () => void {
  onChange(readThemeColors());
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const listener = () => onChange(readThemeColors());
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}
