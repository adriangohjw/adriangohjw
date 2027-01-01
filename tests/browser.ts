import { existsSync } from "node:fs";
import path from "node:path";

const DIST = path.join(import.meta.dir, "../dist");
const WAIT_MS = 4000;
const JOIN_ALREADY_OPEN_CHROME = false;

const HEADLESS_CHROME_DEFAULTS_TO_REDUCE = [
  "prefers-reduced-motion",
  "prefers-reduced-transparency",
];

if (!existsSync(DIST)) {
  throw new Error("dist/ is missing. Run `bun run build` first.");
}

export interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

const withoutAnalytics = new HTMLRewriter().on(
  'script[src*="googletagmanager"]',
  {
    element(element) {
      element.remove();
    },
  },
);

const failingOnce = new Set<string>();

export const failNextRequestFor = (pathnameEnd: string): void => {
  failingOnce.add(pathnameEnd);
};

export const hasFailed = (pathnameEnd: string): boolean =>
  !failingOnce.has(pathnameEnd);

const shouldFail = (pathname: string): boolean => {
  const match = [...failingOnce].find((end) => pathname.endsWith(end));

  return match !== undefined && failingOnce.delete(match);
};

const server = Bun.serve({
  port: 0,
  fetch(request) {
    const pathname = decodeURI(new URL(request.url).pathname);

    if (shouldFail(pathname)) {
      return new Response("Unavailable", { status: 503 });
    }

    const page = path.join(
      DIST,
      pathname === "/" ? "index.html" : `${pathname}.html`,
    );

    if (existsSync(page)) {
      return withoutAnalytics.transform(new Response(Bun.file(page)));
    }

    const asset = path.join(DIST, pathname);

    return existsSync(asset)
      ? new Response(Bun.file(asset))
      : new Response("Not found", { status: 404 });
  },
});

const useChrome =
  process.platform !== "darwin" || process.env.BUN_CHROME_PATH !== undefined;

export const view = new Bun.WebView({
  backend: useChrome
    ? {
        type: "chrome",
        url: JOIN_ALREADY_OPEN_CHROME,
        // Bun loses the page when Chrome restores it from this cache.
        argv: ["--disable-features=BackForwardCache"],
      }
    : "webkit",
});

server.unref();

export const waitFor = async (condition: string): Promise<void> => {
  const isMet = await view.evaluate<boolean>(`new Promise((resolve) => {
    const deadline = performance.now() + ${WAIT_MS};
    const check = () => {
      if (${condition}) resolve(true);
      else if (performance.now() > deadline) resolve(false);
      else setTimeout(check, 20);
    };
    check();
  })`);

  if (!isMet) {
    throw new Error(`Timed out waiting for: ${condition}`);
  }
};

const waitForIslandsToHydrate = async (): Promise<void> => {
  await waitFor(`document.querySelector("astro-island[ssr]") === null`);
};

export const open = async (
  pathname: string,
  [width, height]: readonly [number, number],
  colorScheme?: "dark" | "light",
): Promise<void> => {
  await view.navigate("about:blank");

  await view.resize(width, height);

  if (useChrome) {
    await view.cdp("Emulation.setEmulatedMedia", {
      features: [
        ...HEADLESS_CHROME_DEFAULTS_TO_REDUCE.map((name) => ({
          name,
          value: "no-preference",
        })),
        ...(colorScheme === undefined
          ? []
          : [{ name: "prefers-color-scheme", value: colorScheme }]),
      ],
    });
  }

  await view.navigate(new URL(pathname, server.url).href);

  await waitForIslandsToHydrate();
};

export const box = async (selector: string): Promise<Box> =>
  await view.evaluate<Box>(
    `document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect().toJSON()`,
  );

export const waitForPageAfter = async (
  navigate: () => Promise<void>,
): Promise<string> => {
  const navigated = Promise.withResolvers<string>();

  view.onNavigated = navigated.resolve;

  await navigate();

  const url = await navigated.promise;

  // oxlint-disable-next-line unicorn/no-null -- Bun's type for removing the listener.
  view.onNavigated = null;

  await waitFor(`document.readyState === "complete"`);

  return url;
};
