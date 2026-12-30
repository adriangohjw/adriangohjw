interface Context {
  request: Request;
  env: { ASSETS: { fetch: (request: Request) => Promise<Response> } };
  next: () => Promise<Response>;
}

const BYTES_PER_TOKEN = 4;

const quality = (accept: string, type: string): number => {
  for (const range of accept.toLowerCase().split(",")) {
    const [mediaType = "", ...params] = range
      .split(";")
      .map((part) => part.trim());
    if (mediaType === type) {
      const weight = params.find((param) => param.startsWith("q="));
      return weight === undefined ? 1 : Number(weight.slice(2)) || 0;
    }
  }
  return 0;
};

const prefersMarkdown = (accept: string): boolean => {
  const markdown = quality(accept, "text/markdown");
  return markdown > 0 && markdown >= quality(accept, "text/html");
};

const markdownUrl = (url: string): URL => {
  const target = new URL(url);
  const page = target.pathname === "/" ? "/index" : target.pathname;
  target.pathname = `${page}.md`;
  return target;
};

const withVaryAccept = (response: Response): Response => {
  const varied = new Response(response.body, response);
  varied.headers.append("Vary", "Accept");
  return varied;
};

export const onRequest = async ({
  request,
  env,
  next,
}: Context): Promise<Response> => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return next();
  }
  if (prefersMarkdown(request.headers.get("Accept") ?? "")) {
    const asset = await env.ASSETS.fetch(new Request(markdownUrl(request.url)));
    if (asset.ok) {
      const markdown = await asset.text();
      const bytes = new TextEncoder().encode(markdown).length;
      const response = withVaryAccept(new Response(markdown, asset));
      response.headers.set("Content-Type", "text/markdown; charset=utf-8");
      response.headers.set(
        "X-Markdown-Tokens",
        String(Math.floor(bytes / BYTES_PER_TOKEN)),
      );
      return request.method === "HEAD"
        ? new Response(null, response)
        : response;
    }
  }
  return withVaryAccept(await next());
};
