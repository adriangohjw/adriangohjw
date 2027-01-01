interface Context {
  request: Request;
  env: { ASSETS: { fetch: (url: string) => Promise<Response> } };
  next: () => Promise<Response>;
}

const findAsset = async ({
  request,
  env,
  next,
}: Context): Promise<Response> => {
  if (request.headers.get("Accept")?.includes("text/markdown") === true) {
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

  if (new URL(context.request.url).pathname === "/") {
    response.headers.append(
      "Link",
      '</llms.txt>; rel="describedby"; type="text/plain"',
    );
  }

  return response;
};
