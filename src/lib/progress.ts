// Reading progress: a bar and a percentage at the bottom, and in the tab title.
const bar = document.querySelector<HTMLElement>(".progress div");
const label = document.querySelector<HTMLElement>(".progress span");
const { title } = document;

const update = (): void => {
  const read = window.scrollY + window.innerHeight;
  const total = document.documentElement.scrollHeight;
  const percentage = `${Math.min(100, Math.round((read / total) * 100))}%`;
  if (window.scrollY > 0) {
    document.title = `${percentage} • ${title}`;
  }
  if (bar && label) {
    bar.style.width = percentage;
    label.textContent = percentage;
  }
};

update();
window.addEventListener("load", update);
window.addEventListener("resize", update);
window.addEventListener("scroll", update, { passive: true });
