// Marks the navbar compact while scrolling down; global.css shrinks it on phones.
const MIN_SCROLL = 8;

const header = document.querySelector("header");
let lastY = window.scrollY;

window.addEventListener(
  "scroll",
  () => {
    const maxY = document.documentElement.scrollHeight - window.innerHeight;
    // Safari scrolls past both ends and bounces back.
    const y = Math.min(Math.max(window.scrollY, 0), maxY);
    const isAtEnd = y === 0 || y >= maxY - 1;
    if (isAtEnd || Math.abs(y - lastY) >= MIN_SCROLL) {
      header?.classList.toggle("compact", !isAtEnd && y > lastY);
      lastY = y;
    }
  },
  { passive: true },
);
