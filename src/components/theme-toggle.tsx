import { useEffect, useState } from "react";
import type { JSX } from "react";

const SYSTEM_DARK = "(prefers-color-scheme: dark)";

const applySavedTheme = (): void => {
  document.documentElement.style.colorScheme =
    sessionStorage.getItem("theme") ?? "";
};

const isSavedOrSystemThemeDark = (): boolean => {
  const saved = sessionStorage.getItem("theme");

  return saved === null
    ? globalThis.matchMedia(SYSTEM_DARK).matches
    : saved === "dark";
};

interface Theme {
  isDark: boolean | undefined;
  toggle: () => void;
}

const useTheme = (): Theme => {
  const [isDark, setIsDark] = useState<boolean>();

  useEffect(() => {
    const sync = (): void => {
      applySavedTheme();

      setIsDark(isSavedOrSystemThemeDark());
    };

    const systemDark = globalThis.matchMedia(SYSTEM_DARK);

    sync();

    systemDark.addEventListener("change", sync);

    // The back button can restore a page from before the toggle was used.
    window.addEventListener("pageshow", sync);

    return (): void => {
      systemDark.removeEventListener("change", sync);

      window.removeEventListener("pageshow", sync);
    };
  }, []);

  const toggle = (): void => {
    const theme = isDark === true ? "light" : "dark";

    sessionStorage.setItem("theme", theme);

    void cookieStore.set({
      name: "theme",
      value: theme,
      path: "/",
      sameSite: "lax",
    });

    applySavedTheme();

    setIsDark(isSavedOrSystemThemeDark());
  };

  return { isDark, toggle };
};

export const ThemeToggle = (): JSX.Element => {
  const { isDark, toggle } = useTheme();

  return (
    <button
      className="theme"
      type="button"
      aria-label="Dark mode"
      aria-pressed={isDark}
      title="Toggle dark mode"
      onClick={toggle}
    >
      <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
        <circle
          cx="8"
          cy="8"
          r="6.75"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path d="M8 1.25a6.75 6.75 0 0 1 0 13.5z" fill="currentColor" />
      </svg>
    </button>
  );
};
