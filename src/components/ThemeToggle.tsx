import { useEffect, useState } from "react";

const SYSTEM_DARK = "(prefers-color-scheme: dark)";

/** Applies the saved theme, or the system's if there is none, and returns whether it is dark. */
const applyTheme = (): boolean => {
  const saved = sessionStorage.getItem("theme");
  document.documentElement.style.colorScheme = saved ?? "";
  return saved === null
    ? window.matchMedia(SYSTEM_DARK).matches
    : saved === "dark";
};

/**
 * Follows the system until used; the choice lasts until the tab is closed.
 * Base.astro applies a saved choice before the page paints.
 */
export const ThemeToggle = () => {
  // The server cannot know the theme, so this is unset until mount.
  const [isDark, setIsDark] = useState<boolean>();

  useEffect(() => {
    const sync = (): void => {
      setIsDark(applyTheme());
    };
    const systemDark = window.matchMedia(SYSTEM_DARK);
    sync();
    systemDark.addEventListener("change", sync);
    // The back button can restore a page from before the toggle was used.
    window.addEventListener("pageshow", sync);
    return () => {
      systemDark.removeEventListener("change", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);

  const toggle = (): void => {
    sessionStorage.setItem("theme", isDark === true ? "light" : "dark");
    setIsDark(applyTheme());
  };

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
