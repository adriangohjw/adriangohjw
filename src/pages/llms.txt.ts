import type { APIRoute } from "astro";

import { postUrl } from "../lib/post-details";
import type { Post } from "../lib/post-details";
import { getPosts } from "../lib/posts";

const ABOUT = `# Adrian Goh

> Adrian Goh is a software engineer in Singapore, writing about databases, performance and developer experience.

- Current: Senior Software Engineer @ [Open Government Products (OGP)](https://www.open.gov.sg/) since 2024
- Main quest: Building [Isomer](https://www.isomer.gov.sg/) and empowering government to set up better, faster and cheaper websites
- Side quest: Optimise teams' DX, e.g. adopt oxc, TS7, PNPM, and sped up tests and build by up to 10x
- 2018 - 2024: Co-Founder (Eng. & Product) @ [NodeFlair](https://nodeflair.com) (Series A). Scaled to >400k monthly visitors.
- 2017, 2018: Data & Product @ [ShopBack](https://www.shopback.sg)
- Tech stacks: \`.ts\` \`.rb\` \`.py\`

## Other projects

- [Telegram Sync](https://github.com/adriangohjw/telegram-sync)
- [LinkedIn Queens Game Solver](https://linkedin-queens-game-solver.adriangohjw.com/)`;

const CONTACT = `## Contact

- Email: [hello@adriangohjw.com](mailto:hello@adriangohjw.com)
- [GitHub](https://github.com/adriangohjw)
- [LinkedIn](https://www.linkedin.com/in/adriangohjw)
- [X](https://x.com/adriangohjw)
`;

const PAGES = [
  ["/", "Home"],
  ["/blog", "Blog"],
  ["/talks", "Talks"],
  ["/study", "Study"],
  ["/resume", "Resume"],
] as const;

export const GET: APIRoute = async ({ site }) => {
  const [blog, talks] = await Promise.all([
    getPosts("blog"),
    getPosts("talks"),
  ]);

  const link = (path: string): string => new URL(path, site).href;

  const list = (posts: Post[]): string =>
    posts
      .map(
        (post) =>
          `- [${post.data.title}](${link(postUrl(post))}): ${post.data.description}`,
      )
      .join("\n");

  const pages = PAGES.map(
    ([path, label]) => `- [${label}](${link(path)})`,
  ).join("\n");

  const sections = [
    ABOUT,
    `## Pages\n\n${pages}`,
    `## Blog posts\n\n${list(blog)}`,
    `## Talks\n\n${list(talks)}`,
    CONTACT,
  ];

  return new Response(sections.join("\n\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
