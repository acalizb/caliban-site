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
<p>${esc((feed.description || "").toLowerCase())}</p>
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
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,600;1,400&display=swap" rel="stylesheet">
<style>
:root { --bg: #d9d9d9; --fg: #000; --dim: #555; }
html { background: var(--bg); color: var(--fg); }
body { font-family: "EB Garamond", Garamond, Georgia, serif; font-size: 17px; line-height: 1.5;
  max-width: 46rem; margin: 2rem auto 4rem; padding: 0 1.25rem; }
header .top { font-size: .9rem; color: var(--dim); margin: 0 0 1.25rem; }
h1 { font-weight: 400; font-size: 2.1rem; margin: 0 0 1rem; }
h1 a { text-decoration: none; }
h2 { font-weight: 400; font-size: 1.4rem; margin: 2rem 0 .75rem 1.25rem; }
a { color: var(--fg); text-decoration: underline; text-underline-offset: 2px; }
a:hover { color: var(--dim); }
ol { padding-left: 2.5rem; }
li { margin: .15rem 0; }
.date, .meta { color: var(--dim); font-size: .9rem; }
nav { font-size: .95rem; margin-bottom: 1.5rem; }
article { margin: 1.5rem 0; }
article h1, article h2, article h3 { font-weight: 600; margin-left: 0; }
article img { max-width: 100%; height: auto; display: block; margin: 1rem auto; }
article figure { margin: 1.5rem 0; }
article figcaption { color: var(--dim); font-size: .9rem; text-align: center; }
article blockquote { margin: 1rem 0; padding-left: 1rem; border-left: 1px solid var(--dim); }
article hr { border: 0; border-top: 1px solid #555; margin: 2rem 0; }
.footnote, .footnote-content { font-size: .9rem; }
footer { margin-top: 3rem; font-size: .9rem; color: var(--dim); }
</style>
</head>
<body>
<header>
<h1><a href="/">${esc(siteTitle.toLowerCase())}</a></h1>
<nav><a href="/">writings</a> · <a href="/about">about</a> · <a href="${SUBSTACK}">substack</a> · <a href="${SUBSTACK}/feed">rss</a></nav>
</header>
<main>
${title && title !== "about" ? `<h2 style="margin-left:0">${esc(title.toLowerCase())}</h2>` : ""}
${body}
</main>
<footer>— calibán de las letras</footer>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
