// Light/dark toggle. Follows the system until used; the choice lasts until the tab is closed.
// Base.astro applies a saved choice before the page paints.
const button = document.querySelector<HTMLElement>(".theme");
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

const sync = (): void => {
  const saved = sessionStorage.getItem("theme");
  document.documentElement.style.colorScheme = saved ?? "";
  const isDark = saved === null ? systemDark.matches : saved === "dark";
  button?.setAttribute("aria-pressed", String(isDark));
};

sync();
button?.removeAttribute("hidden");
button?.addEventListener("click", () => {
  const isDark = button.getAttribute("aria-pressed") === "true";
  sessionStorage.setItem("theme", isDark ? "light" : "dark");
  sync();
});
systemDark.addEventListener("change", sync);
// The back button can restore a page from before the toggle was used.
window.addEventListener("pageshow", sync);
