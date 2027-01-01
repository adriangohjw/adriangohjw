import { expect, test } from "bun:test";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { toMarkdown, writeMarkdownPages } from "../src/lib/markdown-pages";

const PAGE = `<html><head><title>Ignored</title></head><body><header>Site header</header><main>
<nav>Breadcrumbs</nav><style>p { color: red }</style><script>track()</script>
<h1>Title</h1><h2>Section</h2>
<ul><li>First</li><li>Second</li></ul>
<hr>
<p><time>1 Jan 2027</time><a href="/post">Post</a></p>
<pre data-language="ts"><code>const a = 1;</code></pre>
<iframe title="A talk" src="https://example.com/talk"></iframe>
<iframe></iframe>
<table><thead><tr><th>Name</th><th>Use</th></tr></thead><tbody><tr><td><p>One</p><p>Two</p></td><td>a|b</td></tr></tbody></table>
</main><footer>Site footer</footer></body></html>`;

const MARKDOWN = `# Title

## Section

-   First
-   Second

---

1 Jan 2027 [Post](/post)

\`\`\`ts
const a = 1;
\`\`\`

[A talk](https://example.com/talk)

[]()

| Name | Use |
| --- | --- |
| One Two | a\\|b |
`;

test("converts only the main content of a page", () => {
  expect(toMarkdown(PAGE)).toBe(MARKDOWN);
});

const buildSite = async (): Promise<[string[], string]> => {
  const root = await mkdtemp(path.join(tmpdir(), "markdown-pages-"));

  try {
    await Promise.all(
      ["index.html", "talks/talk.html", "404.html", "site.css"].map(
        async (file) =>
          await Bun.write(path.join(root, file), "<main><h1>Hi</h1></main>"),
      ),
    );

    await writeMarkdownPages({ dir: pathToFileURL(`${root}/`) });

    return await Promise.all([
      readdir(root, { recursive: true }),
      Bun.file(path.join(root, "talks/talk.md")).text(),
    ]);
  } finally {
    await rm(root, { recursive: true });
  }
};

test("writes Markdown next to every built page except the 404 page", async () => {
  const [files, talk] = await buildSite();

  expect(files.toSorted()).toStrictEqual([
    "404.html",
    "index.html",
    "index.md",
    "site.css",
    "talks",
    "talks/talk.html",
    "talks/talk.md",
  ]);

  expect(talk).toBe("# Hi\n");
});
