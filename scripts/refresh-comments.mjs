// Weekly job: copy the public Substack comments into src/substack-comentarios.js.
// Run by .github/workflows/refresh-comments.yml (or: node scripts/refresh-comments.mjs).
import { writeFileSync, readFileSync } from "node:fs";

const SUBSTACK = "https://acaliz.substack.com";
const headers = { "User-Agent": "Mozilla/5.0 (compatible; caliban-site-refresh/1.0)", Accept: "application/json" };
const get = async (url) => {
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
};
const slim = (c) => ({ name: c.name || "", date: c.date, body: c.body || "", deleted: !!c.deleted, children: (c.children || []).map(slim) });

const posts = [];
for (let offset = 0; ; offset += 12) {
  const page = await get(`${SUBSTACK}/api/v1/archive?sort=new&search=&limit=12&offset=${offset}`);
  posts.push(...page);
  if (page.length < 12) break;
}
const out = {};
for (const p of posts.sort((a, b) => a.slug.localeCompare(b.slug))) {
  const j = await get(`${SUBSTACK}/api/v1/post/${p.id}/comments?token=&all_comments=true&sort=best_first`);
  const list = (j.comments || []).map(slim);
  if (list.length) out[p.slug] = list;
}
const file = `// Snapshot of the Substack comments, used when Substack blocks the live request
// (it throttles Cloudflare Workers). Refreshed weekly by .github/workflows/refresh-comments.yml.
export const SUBSTACK_COMENTARIOS = ${JSON.stringify(out, null, 2)};
`;
const old = readFileSync("src/substack-comentarios.js", "utf8");
if (old !== file) writeFileSync("src/substack-comentarios.js", file);
console.log(`posts: ${posts.length}, with comments: ${Object.keys(out).length}`);
