// calibán de las letras: a plain website that mirrors the Substack feed.
// Substack stays the place to write; this site reads /feed and re-renders it.

const SUBSTACK = "https://acaliz.substack.com";
const CACHE_SECONDS = 600; // new posts show up within ~10 minutes

const ABOUT_HTML = `
<p>this is the website of calibán de las letras: cortazareadas y corazonadas.</p>
<p>[about text coming soon.]</p>
`;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const feedUrl = (env && env.FEED_URL) || `${SUBSTACK}/feed`;

    if (path === "/feed" || path === "/rss") {
      return Response.redirect(`${SUBSTACK}/feed`, 302);
    }
    if (path === "/about") {
      const feed = await getFeed(feedUrl, ctx).catch(() => null);
      return page(feed?.title || "calibán de las letras", "about", ABOUT_HTML, feed);
    }

    let feed;
    try {
      feed = await getFeed(feedUrl, ctx);
    } catch (e) {
      return page("calibán de las letras", "unavailable",
        `<p>the writings can't be loaded right now. read them on <a href="${SUBSTACK}">substack</a>.</p>`,
        null, 503);
    }

    if (path === "/") return page(feed.title, null, indexBody(feed), feed);

    const m = path.match(/^\/p\/([a-z0-9-]+)$/i);
    if (m) {
      const post = feed.items.find((i) => i.slug === m[1]);
      if (post) return page(feed.title, post.title, await postBody(post), feed);
    }
    return page(feed.title, "not found",
      `<p>nothing here. <a href="/">back to the writings</a>.</p>`, feed, 404);
  },
};

// ---------- feed ----------

async function getFeed(feedUrl, ctx) {
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const key = new Request(feedUrl);
  let res = cache ? await cache.match(key) : null;
  if (!res) {
    const upstream = await fetch(feedUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; caliban-site/1.0)", Accept: "application/rss+xml, text/xml" },
    });
    if (!upstream.ok) throw new Error(`feed ${upstream.status}`);
    const body = await upstream.text();
    res = new Response(body, {
      headers: { "Content-Type": "text/xml; charset=utf-8", "Cache-Control": `public, max-age=${CACHE_SECONDS}` },
    });
    if (cache) {
      const p = cache.put(key, res.clone());
      ctx && ctx.waitUntil ? ctx.waitUntil(p) : await p;
    }
  }
  return parseFeed(await res.text());
}

export function parseFeed(xml) {
  const channel = xml.split(/<item>/)[0];
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => {
    const link = tag(it, "link");
    const slugMatch = link.match(/\/p\/([^/?#]+)/);
    return {
      title: decode(tag(it, "title")),
      subtitle: decode(tag(it, "description")),
      link,
      slug: slugMatch ? slugMatch[1] : "",
      date: new Date(tag(it, "pubDate")),
      html: tag(it, "content:encoded"),
    };
  }).filter((i) => i.slug);
  items.sort((a, b) => b.date - a.date);
  return {
    title: decode(tag(channel, "title")) || "calibán de las letras",
    description: decode(tag(channel, "description")),
    items,
  };
}

function tag(s, name) {
  const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`);
  const m = s.match(re);
  if (!m) return "";
  const v = m[1].trim();
  const cdata = v.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/);
  return cdata ? cdata[1] : v;
}

function decode(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function fmtDate(d) {
  return isNaN(d) ? "" : `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

// ---------- pages ----------

function indexBody(feed) {
  const list = feed.items.map((i) =>
    `<li><a href="/p/${esc(i.slug)}"><i>${esc(i.title.toLowerCase())}</i></a> <span class="date">— ${fmtDate(i.date)}</span></li>`
  ).join("\n");
  return `
<p class="hero"><img src="/codex.jpg" alt="" width="990" height="516"></p>
<p class="center">${esc((feed.description || "").toLowerCase())}</p>
<p>welcome. below are my writings, newest first. they're also sent out on <a href="${SUBSTACK}">substack</a>, where you can subscribe.</p>
<h2>writings</h2>
<ol reversed>
${list}
</ol>`;
}

async function postBody(post) {
  const content = await cleanContent(post.html);
  return `
<p class="meta">${fmtDate(post.date)}${post.subtitle ? ` · <i>${esc(post.subtitle.toLowerCase())}</i>` : ""}</p>
<article>
${content}
</article>
<p class="meta">— <a href="${esc(post.link)}">read on substack</a> · <a href="/">all writings</a></p>`;
}

// Strip Substack's widgets and make links point at this site.
async function cleanContent(html) {
  const host = new URL(SUBSTACK).host;
  const remove = { element(el) { el.remove(); } };
  const rewriter = new HTMLRewriter()
    .on(".subscription-widget-wrap, .subscription-widget-wrap-editor, .subscribe-widget, .button-wrapper, .captioned-button-wrap, .share-dialog, .image-link-expand, .digest-post-embed, script, style, svg, button, form, input", remove)
    .on("img", {
      element(el) {
        el.removeAttribute("srcset");
        el.removeAttribute("sizes");
        el.removeAttribute("width");
        el.removeAttribute("height");
        el.setAttribute("loading", "lazy");
      },
    })
    .on("a", {
      element(el) {
        const href = el.getAttribute("href");
        if (!href) return;
        try {
          const u = new URL(href, SUBSTACK);
          if (u.host === host && u.pathname.startsWith("/p/")) {
            el.setAttribute("href", u.hash && /footnote/.test(u.hash) ? u.hash : u.pathname + u.hash);
            el.removeAttribute("target");
          }
        } catch {}
      },
    })
    .on("[class]", { element(el) { if (!/footnote/.test(el.getAttribute("class"))) el.removeAttribute("class"); } })
    .on("[style]", { element(el) { el.removeAttribute("style"); } });
  return rewriter.transform(new Response(html)).text();
}

function page(siteTitle, title, body, feed, status = 200) {
  const docTitle = title ? `${title} · ${siteTitle}` : siteTitle;
  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(docTitle.toLowerCase())}</title>
<meta name="description" content="${esc(feed?.description || "")}">
<link rel="alternate" type="application/rss+xml" title="${esc(siteTitle)}" href="${SUBSTACK}/feed">
<style>
html { background: #d9d9d9; }
body { font-family: "Times New Roman", Times, serif; font-size: 16px; line-height: 1.35; color: #000; margin: 0; padding: 10px 0 30px; }
a { color: #0000cc; }
a:visited { color: #551a8b; }
.frame { width: 720px; max-width: 94%; margin: 0 auto; background: #fff;
  border-left: 8px double #000080; border-right: 8px double #000080; }
.bar { height: 22px; background: #000080; }
.yel { height: 20px; background: #ffff99; }
.head { text-align: center; padding: 14px 12px 16px; }
.head h1 { font-size: 30px; font-weight: bold; color: #000080; margin: 0 0 6px; }
.head h1 a { color: #000080; text-decoration: none; }
.head .sub { font-size: 15px; margin: 0; }
.cols { display: flex; }
.side { width: 150px; flex: none; text-align: center; font-size: 15px; border-right: 8px solid #ffff99; padding: 10px 0; }
.side a { display: block; padding: 26px 6px; }
.main { flex: 1; min-width: 0; padding: 14px 18px 24px; }
.main h2 { font-size: 22px; font-weight: bold; color: #000080; margin: 18px 0 8px; }
.hero { margin: 0 0 12px; text-align: center; }
.hero img { max-width: 100%; height: auto; }
.center { text-align: center; }
ol { padding-left: 2.2rem; }
li { margin: 4px 0; }
.date, .meta { font-size: 14px; color: #333; }
article { margin: 14px 0; }
article h1, article h2, article h3 { font-weight: bold; color: #000080; }
article img { max-width: 100%; height: auto; display: block; margin: 14px auto; }
article figure { margin: 18px 0; }
article figcaption { font-size: 14px; text-align: center; }
article blockquote { margin: 12px 0; padding-left: 14px; border-left: 3px solid #000080; }
article hr { border: 0; border-top: 1px solid #000080; margin: 22px 0; }
.footnote, .footnote-content { font-size: 14px; }
footer { text-align: center; font-size: 13px; padding: 10px; }
@media (max-width: 600px) {
  .cols { display: block; }
  .side { width: auto; border-right: 0; border-bottom: 8px solid #ffff99; padding: 4px 0; }
  .side a { display: inline-block; padding: 8px 10px; }
}
</style>
</head>
<body>
<div class="frame">
<div class="bar"></div>
<div class="yel"></div>
<div class="head">
<h1><a href="/">${esc(siteTitle.toLowerCase())}</a></h1>
<p class="sub">${esc((feed?.description || "").toLowerCase())}</p>
</div>
<div class="yel"></div>
<div class="cols">
<nav class="side">
<a href="/">writings</a>
<a href="/about">about</a>
<a href="${SUBSTACK}">substack</a>
<a href="${SUBSTACK}/feed">rss</a>
</nav>
<main class="main">
${title && title !== "about" ? `<h2 style="margin-top:0">${esc(title.toLowerCase())}</h2>` : ""}
${body}
</main>
</div>
<div class="yel"></div>
<div class="bar"></div>
</div>
<footer>— calibán de las letras</footer>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
