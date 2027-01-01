interface Context {
  request: Request;
  env: { ASSETS: { fetch: (url: string) => Promise<Response> } };
  next: () => Promise<Response>;
}

const prefersMarkdown = (accept: string): boolean => {
  const qualities = new Map(
    accept
      .toLowerCase()
      .split(",")
      .map((range) => {
        const [type = "", ...params] = range
          .split(";")
          .map((part) => part.trim());

        const quality = params.find((param) => param.startsWith("q="));

        return [
          type,
          quality === undefined ? 1 : Number(quality.slice(2)),
        ] as const;
      }),
  );

  const markdown = qualities.get("text/markdown") ?? 0;

  const html =
    qualities.get("text/html") ??
    qualities.get("text/*") ??
    qualities.get("*/*") ??
    0;

  return markdown > 0 && markdown >= html;
};

const findAsset = async ({
  request,
  env,
  next,
}: Context): Promise<Response> => {
  if (prefersMarkdown(request.headers.get("Accept") ?? "")) {
    const url = new URL(request.url);

    url.pathname = `${url.pathname === "/" ? "/index" : url.pathname}.md`;

    const markdown = await env.ASSETS.fetch(url.href);

    if (markdown.ok) {
      return markdown;
    }
  }

  return await next();
};

export const onRequest = async (context: Context): Promise<Response> => {
  const asset = await findAsset(context);

  const response = new Response(asset.body, asset);

  response.headers.append("Vary", "Accept");

  response.headers.set("Cache-Control", "no-store");

  if (new URL(context.request.url).pathname === "/") {
    response.headers.append(
      "Link",
      '</llms.txt>; rel="describedby"; type="text/plain"',
    );
  }

  return response;
};
