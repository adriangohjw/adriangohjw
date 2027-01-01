const MIN_SCROLL = 8;

const header = document.querySelector("header");

const getMaxScrollY = (): number =>
  document.documentElement.scrollHeight - window.innerHeight;

const getScrollYWithoutOverscroll = (): number =>
  Math.min(Math.max(window.scrollY, 0), getMaxScrollY());

let lastY = window.scrollY;

window.addEventListener(
  "scroll",
  () => {
    const y = getScrollYWithoutOverscroll();
    const isAtEnd = y === 0 || y >= getMaxScrollY() - 1;
    if (isAtEnd || Math.abs(y - lastY) >= MIN_SCROLL) {
      header?.classList.toggle("scrolling-down", !isAtEnd && y > lastY);
      lastY = y;
    }
  },
  { passive: true },
);
