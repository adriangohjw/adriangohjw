import { useLayoutEffect, useState } from "react";
import type { JSX } from "react";

const MIN_SCROLL = 8;

const NAV = [
  {
    href: "/",
    label: "Home",
    iconPath: "M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z",
  },
  {
    href: "/blog",
    label: "Blog",
    iconPath:
      "M12 6.5C10 5 7 4.5 3 4.5v13.5c4 0 7 .5 9 2 2-1.5 5-2 9-2V4.5c-4 0-7 .5-9 2zm0 0V20",
  },
  {
    href: "/talks",
    label: "Talks",
    iconPath:
      "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21",
  },
  {
    href: "/resume",
    label: "Resume",
    iconPath: "M6 3h8l4.5 4.5V21H6zM14 3v4.5h4.5M9 12.5h6M9 16.5h6",
  },
  {
    href: "/search",
    label: "Search",
    iconPath: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20",
  },
] as const;

interface Props {
  readonly path: string;
  readonly parentNavHref?: string | undefined;
}

const getMaxScrollY = (): number =>
  document.documentElement.scrollHeight - window.innerHeight;

const getScrollYWithoutOverscroll = (): number =>
  Math.min(Math.max(window.scrollY, 0), getMaxScrollY());

const useIsScrollingDown = (): boolean => {
  const [isScrollingDown, setIsScrollingDown] = useState(false);

  // Runs during hydration. useEffect would wait for a paint and miss scrolling before it.
  useLayoutEffect(() => {
    let lastY = window.scrollY;

    const onScroll = (): void => {
      const scrollY = getScrollYWithoutOverscroll();
      const isAtEnd = scrollY === 0 || scrollY >= getMaxScrollY() - 1;

      if (isAtEnd || Math.abs(scrollY - lastY) >= MIN_SCROLL) {
        setIsScrollingDown(!isAtEnd && scrollY > lastY);

        lastY = scrollY;
      }
    };

    window.addEventListener("scroll", onScroll);

    return (): void => {
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return isScrollingDown;
};

export const Navbar = ({ path, parentNavHref }: Props): JSX.Element => {
  const isScrollingDown = useIsScrollingDown();

  const getAriaCurrent = (href: string): "page" | "true" | undefined => {
    if (href === path) {
      return "page";
    }

    return href === parentNavHref ? "true" : undefined;
  };

  return (
    <header
      id="navbar"
      className={isScrollingDown ? "scrolling-down" : undefined}
    >
      <nav aria-label="Main">
        {NAV.map(({ href, label, iconPath }) => (
          <a
            key={href}
            className="nav-item"
            href={href}
            title={label}
            aria-current={getAriaCurrent(href)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={iconPath} />
            </svg>
            {label}
          </a>
        ))}
      </nav>
    </header>
  );
};
