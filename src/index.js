import { ANNOUNCEMENTS } from "./announcements.js";
import { ARCHIVERO } from "./archivero.js";

// calibán de las letras: a plain website that mirrors the Substack feed.
// Substack stays the place to write; this site reads /feed and re-renders it.
// Spanish by default; /lang/en switches to English (cookie) with inverted colors.

const SUBSTACK = "https://acaliz.substack.com";
const CACHE_SECONDS = 600; // new posts show up within ~10 minutes
const CODEX_PDF = "https://www.uwosh.edu/faculty_staff/cortes/classes/Spring%202011/364/Codice%20Borgia/Codice%20Borgia.pdf";

const STR = {
  es: {
    htmlLang: "es",
    writings: "escritos", archivero: "archivero", messages: "mensajes", about: "contacto", discussion: "discusión", reply: "responder", substack: "substack",
    announcements: "anuncios", noAnnouncements: "todavía no hay anuncios.",
    langToggle: "english, please",
    welcome: `bienvenidx. aquí están mis escritos, del más reciente al más antiguo. también salen por <a href="${SUBSTACK}">substack</a>, donde puedes suscribirte.`,
    caption: `un sacrificio (pozole) en honor al Movimiento — <a href="${CODEX_PDF}">del códice borgia</a>`,
    readOnSubstack: "leer en substack", commentsOnSubstack: "comentarios en substack", allWritings: "todos los escritos",
    comments: "comentarios", name: "nombre", message: "mensaje", send: "enviar", noMessages: "todavía no hay mensajes.",
    guestbookIntro: "deja un mensaje, un saludo o una respuesta. los mensajes aparecen de inmediato.",
    notices: { vacio: "escribe tu nombre y un mensaje.", enlaces: "máximo dos enlaces por mensaje.", rapido: "demasiados mensajes seguidos. intenta de nuevo más tarde." },
    notFound: `no hay nada aquí. <a href="/">volver a los escritos</a>.`,
    unavailable: `no se pueden cargar los escritos ahora. léelos en <a href="${SUBSTACK}">substack</a>.`,
    pending: "pendiente", unsorted: "sin clasificar", menu: "menú", resizeHint: "arrastra para ajustar el ancho",
    aboutHtml: `
<p>hola y bienvenidx! me llamo andrés cáliz y este es mi blog / archivo semi-actualizado de algunos de mis proyectos personales literarios y filosóficos.</p>
<p>me pueden contactar por email <a href="mailto:ancaliz06@gmail.com">ancaliz06@gmail.com</a> o telepáticamente.</p>`,
    months: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
  },
  en: {
    htmlLang: "en",
    writings: "writings", archivero: "archive", messages: "messages", about: "contact", discussion: "discussion", reply: "reply", substack: "substack",
    announcements: "announcements", noAnnouncements: "no announcements yet.",
    langToggle: "español, por favor",
    welcome: `welcome. here are my writings, newest first. they also go out on <a href="${SUBSTACK}">substack</a>, where you can subscribe.`,
    caption: `a sacrifice (pozole) in honor of the Movement — <a href="${CODEX_PDF}">from the borgia codex</a>`,
    readOnSubstack: "read on substack", commentsOnSubstack: "comments on substack", allWritings: "all writings",
    comments: "comments", name: "name", message: "message", send: "send", noMessages: "no messages yet.",
    guestbookIntro: "leave a message, a greeting or a reply. messages appear right away.",
    notices: { vacio: "write your name and a message.", enlaces: "two links per message at most.", rapido: "too many messages in a row. try again later." },
    notFound: `nothing here. <a href="/">back to the writings</a>.`,
    unavailable: `the writings can't be loaded right now. read them on <a href="${SUBSTACK}">substack</a>.`,
    pending: "forthcoming", unsorted: "unsorted", menu: "menu", resizeHint: "drag to adjust the width",
    aboutHtml: `
<p>hello and welcome! my name is andrés cáliz and this is my blog / semi-updated archive of some of my personal literary and philosophical projects.</p>
<p>you can contact me by email at <a href="mailto:ancaliz06@gmail.com">ancaliz06@gmail.com</a> or telepathically.</p>`,
    months: ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
  },
};

function getLang(request) {
  const m = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)lang=(en|es)/);
  return m ? m[1] : "es";
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const feedUrl = (env && env.FEED_URL) || `${SUBSTACK}/feed`;
    const lang = getLang(request);

    const lm = path.match(/^\/lang\/(en|es)$/);
    if (lm) {
      let back = url.searchParams.get("back") || "/";
      if (!/^\/(?!\/)[^\s\\]*$/.test(back)) back = "/";
      return new Response(null, {
        status: 302,
        headers: { Location: back, "Set-Cookie": `lang=${lm[1]}; Path=/; Max-Age=31536000; SameSite=Lax`, "Cache-Control": "no-store" },
      });
    }

    if (request.method === "POST" && path === "/mensajes") {
      return postMessage(request, env, ctx, feedUrl, lang);
    }
    if (path === "/feed" || path === "/rss") {
      return Response.redirect(`${SUBSTACK}/feed`, 302);
    }

    // Feed is optional for these pages (title and description only).
    let feed = null;
    let feedError = null;
    try {
      feed = await getFeed(feedUrl, ctx);
    } catch (e) {
      feedError = e;
    }
    const R = {
      lang,
      L: STR[lang],
      siteTitle: feed?.title || "calibán de las letras",
      desc: feed?.description || "",
      path: url.pathname,
      feed,
    };

    if (path === "/mensajes") {
      const rows = await getMessages(env, "guestbook");
      const body = `<p>${R.L.guestbookIntro}</p>` + commentsHtml(R, "guestbook", rows, "/mensajes", url.searchParams.get("e"));
      return page(R, R.L.messages, body);
    }
    if (path === "/about" || path === "/sobre-mi" || path === "/contacto") return page(R, R.L.about, R.L.aboutHtml);
    if (path === "/archivero") return page(R, R.L.archivero, archiveroBody(R));

    if (feedError) return page(R, "", `<p>${R.L.unavailable}</p>`, 503);
    if (path === "/") return page(R, null, indexBody(R));

    const m = path.match(/^\/p\/([a-z0-9-]+)$/i);
    if (m) {
      const post = feed.items.find((i) => i.slug === m[1]);
      if (post) return page(R, post.title, await postBody(R, post, env, url));
    }
    return page(R, "404", `<p>${R.L.notFound}</p>`, 404);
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

function fmtDate(d, L) {
  return isNaN(d) ? "" : `${d.getUTCDate()} ${L.months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

// ---------- messages (D1) ----------

let schemaReady = null;
async function getDb(env) {
  if (!schemaReady) {
    schemaReady = (async () => {
      await env.DB.batch([
        env.DB.prepare("CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, scope TEXT NOT NULL, name TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL, ip_hash TEXT)"),
        env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_messages_scope ON messages (scope, created_at)"),
      ]);
      try { await env.DB.prepare("ALTER TABLE messages ADD COLUMN parent_id INTEGER").run(); } catch (e) { /* already there */ }
    })().catch((e) => { schemaReady = null; throw e; });
  }
  await schemaReady;
  return env.DB;
}

async function getMessages(env, scope) {
  try {
    const d = await getDb(env);
    const r = await d.prepare("SELECT id, name, body, created_at, parent_id FROM messages WHERE scope = ? ORDER BY created_at ASC LIMIT 400").bind(scope).all();
    return r.results || [];
  } catch {
    return [];
  }
}

async function sha(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text + "|caliban"));
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function postMessage(request, env, ctx, feedUrl, lang) {
  const url = new URL(request.url);
  const form = await request.formData().catch(() => null);
  const get = (k) => String((form && form.get(k)) || "");
  let back = get("back");
  if (!/^\/(mensajes|p\/[a-z0-9-]{1,120})$/i.test(back)) back = "/mensajes";
  const to = (suffix) => Response.redirect(`${url.origin}${back}${suffix}`, 303);
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return new Response("forbidden", { status: 403 });
  if (get("website")) return to(""); // honeypot filled: pretend it worked
  const name = get("name").trim().replace(/\s+/g, " ").slice(0, 60);
  const body = get("body").trim().slice(0, 2000);
  const scope = get("scope");
  if (!name || !body) return to("?e=vacio#comentarios");
  if ((body.match(/https?:\/\//gi) || []).length > 2) return to("?e=enlaces#comentarios");
  if (scope !== "guestbook") {
    const m = scope.match(/^p:([a-z0-9-]{1,120})$/i);
    const feed = await getFeed(feedUrl, ctx).catch(() => null);
    if (!m || !feed || !feed.items.some((i) => i.slug === m[1])) return to("?e=vacio#comentarios");
  }
  const d = await getDb(env);
  let parent = parseInt(get("parent"), 10);
  if (parent > 0) {
    const pr = await d.prepare("SELECT id FROM messages WHERE id = ? AND scope = ?").bind(parent, scope).first();
    if (!pr) parent = null;
  } else parent = null;
  const hash = await sha(request.headers.get("CF-Connecting-IP") || "?");
  const now = Date.now();
  const recent = await d.prepare("SELECT COUNT(*) AS n FROM messages WHERE ip_hash = ? AND created_at > ?").bind(hash, now - 10 * 60 * 1000).first();
  const day = await d.prepare("SELECT COUNT(*) AS n FROM messages WHERE ip_hash = ? AND created_at > ?").bind(hash, now - 24 * 60 * 60 * 1000).first();
  if ((recent?.n || 0) >= 3 || (day?.n || 0) >= 20) return to("?e=rapido#comentarios");
  await d.prepare("INSERT INTO messages (scope, name, body, created_at, ip_hash, parent_id) VALUES (?, ?, ?, ?, ?, ?)").bind(scope, name, body, now, hash, parent).run();
  return to("#comentarios");
}

function commentForm(R, scope, back, parent) {
  const L = R.L;
  return `<form method="post" action="/mensajes">
<input type="hidden" name="scope" value="${esc(scope)}">
<input type="hidden" name="back" value="${esc(back)}">
${parent ? `<input type="hidden" name="parent" value="${parent}">` : ""}
<p><label>${L.name}<br><input name="name" maxlength="60" required></label></p>
<p><label>${L.message}<br><textarea name="body" rows="${parent ? 3 : 5}" maxlength="2000" required></textarea></label></p>
<div class="hp" aria-hidden="true"><label>website<input name="website" tabindex="-1" autocomplete="off"></label></div>
<p><button type="submit">${L.send}</button></p>
</form>`;
}

function commentsHtml(R, scope, rows, back, err) {
  const L = R.L;
  const notice = err && L.notices[err] ? `<p class="notice">${L.notices[err]}</p>` : "";
  const kids = new Map();
  const ids = new Set(rows.map((r) => r.id));
  for (const r of rows) {
    const k = r.parent_id && ids.has(r.parent_id) ? r.parent_id : 0;
    if (!kids.has(k)) kids.set(k, []);
    kids.get(k).push(r);
  }
  const node = (r, depth) => {
    const ch = kids.get(r.id) || [];
    return `<div class="msg" id="c${r.id}"><details open><summary class="meta"><b>${esc(r.name)}</b> · ${fmtDate(new Date(r.created_at), L)}${ch.length ? ` · ${ch.length}` : ""}</summary>
<p>${esc(r.body).replace(/\r?\n/g, "<br>")}</p>
${depth < 8 ? `<details class="reply"><summary>${L.reply}</summary>${commentForm(R, scope, back, r.id)}</details>` : ""}
${ch.length ? `<div class="kids">${ch.map((c) => node(c, depth + 1)).join("\n")}</div>` : ""}
</details></div>`;
  };
  const top = (kids.get(0) || []).slice().reverse();
  const list = top.length ? top.map((r) => node(r, 0)).join("\n") : `<p class="meta">${L.noMessages}</p>`;
  return `
<section id="comentarios">
${scope === "guestbook" ? "" : `<h2>${L.discussion}</h2>`}
${notice}
${commentForm(R, scope, back, 0)}
${list}
</section>`;
}

function announcementsHtml(R) {
  const L = R.L;
  if (!ANNOUNCEMENTS.length) return `<p class="meta">${L.noAnnouncements}</p>`;
  return ANNOUNCEMENTS.map((a) => {
    const title = (R.lang === "en" && a.title_en) || a.title;
    const body = (R.lang === "en" && a.body_en) || a.body;
    return `<div class="ann-item"><b>${esc(title)}</b><br><span class="meta">${esc(a.date)}</span>${body}</div>`;
  }).join("\n");
}

// ---------- pages ----------

function subHtml(i) {
  return i.subtitle ? `<br><span class="stl">${esc(i.subtitle)}</span>` : "";
}

function indexBody(R) {
  const { L, feed } = R;
  const list = feed.items.map((i) =>
    `<li><a href="/p/${esc(i.slug)}"><i>${esc(i.title.toLowerCase())}</i></a> <span class="date">— ${fmtDate(i.date, L)}</span>${subHtml(i)}</li>`
  ).join("\n");
  return `
<p class="hero"><img src="/codex.jpg" alt="" width="990" height="516"></p>
<p class="cap">${L.caption}</p>
<p>${L.welcome}</p>
<h2>${L.writings}</h2>
<ol reversed>
${list}
</ol>`;
}

function archiveroBody(R) {
  const { L, lang, feed } = R;
  const bySlug = new Map((feed?.items || []).map((i) => [i.slug, i]));
  const used = new Set();
  const itemLi = (slug) => {
    const i = bySlug.get(slug);
    if (!i) return "";
    used.add(slug);
    return `<li><a href="/p/${esc(i.slug)}"><i>${esc(i.title.toLowerCase())}</i></a> <span class="date">— ${fmtDate(i.date, L)}</span>${subHtml(i)}</li>`;
  };
  const sorted = (slugs) => [...slugs].sort((a, b) => (bySlug.get(b)?.date || 0) - (bySlug.get(a)?.date || 0));
  let html = "";
  const bunny = `<p class="conejo"></p>`;
  let first = true;
  for (const group of ARCHIVERO) {
    if (!first) html += bunny;
    first = false;
    html += `<details class="grp" open><summary><h2>${esc(group[lang])}</h2></summary>`;
    if (group.subtitle) html += `<p class="subtitle">${esc(group["subtitle_" + lang] || group.subtitle)}</p>`;
    for (const sec of group.sections) {
      html += `<details class="abox" open><summary><h3>${esc(sec[lang])}</h3></summary>`;
      if (sec.items) html += `<ul>${sorted(sec.items).map(itemLi).join("\n")}</ul>`;
      if (sec.pending) {
        html += `<ul>${sec.pending.map((p) => `<li><i>${esc(p.title.toLowerCase())}</i> <span class="date">— ${L.pending}</span><br><span class="desc">${esc(p["description_" + lang] || p.description)}</span></li>`).join("\n")}</ul>`;
      }
      html += `</details>`;
    }
    html += `</details>`;
  }
  const rest = (feed?.items || []).filter((i) => !used.has(i.slug) && !ARCHIVERO.some((g) => g.sections.some((s) => (s.items || []).includes(i.slug))));
  if (rest.length) {
    html += bunny + `<details class="grp" open><summary><h2>${L.unsorted}</h2></summary><ul>${rest.map((i) => itemLi(i.slug)).join("\n")}</ul></details>`;
  }
  return html;
}

async function postBody(R, post, env, url) {
  const L = R.L;
  const content = await cleanContent(post.html);
  const rows = await getMessages(env, `p:${post.slug}`);
  const comments = commentsHtml(R, `p:${post.slug}`, rows, `/p/${post.slug}`, url.searchParams.get("e"));
  return `
${post.subtitle ? `<p class="stl big">${esc(post.subtitle)}</p>` : ""}
<p class="meta">${fmtDate(post.date, L)}</p>
<article>
${content}
</article>
<p class="meta">— <a href="${esc(post.link)}">${L.readOnSubstack}</a> · <a href="${esc(post.link)}/comments">${L.commentsOnSubstack}</a> · <a href="/">${L.allWritings}</a></p>
${comments}`;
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

const CSS = `
:root { --paper: #d9d9d9; --ink: #1d1a17; --red: #9b1c2e; --green: #3f5a48; --gold: #c8962a; }
html { background-color: #d9d9d9; }
:root {
  --grain: url("data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .2 0 0 0 0 .2 0 0 0 0 .2 1.3 0 0 0 -.5'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  --stain: url("data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='700' height='700'%3E%3Cfilter id='s'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.008' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .4 0 0 0 0 .4 0 0 0 0 .4 .9 0 0 0 -.3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23s)'/%3E%3C/svg%3E");
  --scroll: url("data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='18' height='20'%3E%3Cpath d='M1 15 C1 4 14 4 14 10 C14 14 8 14 8 10 C8 8 11 8 11 10' fill='none' stroke='%231d1a17' stroke-width='1.3' stroke-linecap='round'/%3E%3C/svg%3E");
}
body { font-family: "EB Garamond", Garamond, Georgia, serif; font-size: 18px; line-height: 1.4; color: var(--ink); margin: 0; padding: 14px 0 34px; }
a { color: var(--red); }
a:visited { color: #7a1c2c; }
a:hover { color: var(--green); }
.frame { position: relative; box-sizing: border-box; width: 760px; max-width: 94%; margin: 0 auto; padding: 0 24px;
  background-color: var(--paper); }
.edge { position: absolute; top: 0; bottom: 0; width: 22px; cursor: ew-resize; touch-action: none; z-index: 2;
  background: repeating-linear-gradient(90deg, var(--ink) 0 3px, var(--green) 3px 10px, var(--ink) 10px 12px, var(--green) 12px 19px, var(--ink) 19px 22px); }
.edge.l { left: 0; } .edge.r { right: 0; }
.bar { height: 24px; margin: 0 -24px;
  background: linear-gradient(var(--ink) 0 3px, var(--green) 3px 10px, var(--ink) 10px 12px, var(--green) 12px 19px, var(--ink) 19px 22px, transparent 22px); }
.bar.b { transform: scaleY(-1); }
.scroll { height: 0; margin: 0 -2px; border-top: 7px double var(--red); }
.head { text-align: center; padding: 14px 12px 16px; }
.head h1 { font-size: 32px; font-weight: bold; color: var(--red); margin: 0 0 6px; letter-spacing: .5px; }
.head h1 a { color: var(--red); text-decoration: none; }
.head .sub { font-size: 16px; margin: 0; font-style: italic; }
.cols { display: flex; }
.side { width: 178px; flex: none; transition: width .15s; text-align: center; font-size: 16px; border-right: 7px double var(--red); padding: 10px 0; }
.side > a { display: block; padding: 22px 6px; }
.main { flex: 1; min-width: 0; padding: 14px 18px 24px; }
.main h2 { font-size: 22px; font-weight: bold; color: var(--red); margin: 18px 0 8px; }
.hero { margin: 0 0 12px; text-align: center; }
.cap { font-size: 13px; font-style: italic; text-align: center; color: #777; margin: -4px 0 16px; }
.cap a { color: #8a2a38; }
.hero img { width: 75%; max-width: 100%; height: auto; border: 3px solid var(--ink); box-sizing: border-box; mix-blend-mode: multiply; }
ol { padding-left: 2.2rem; }
li { margin: 4px 0; }
li::marker { color: var(--green); font-weight: bold; }
.date, .meta { font-size: 14px; color: #444; }
article { margin: 14px 0; }
article h1, article h2, article h3 { font-weight: bold; color: var(--red); }
article img { max-width: 100%; height: auto; display: block; margin: 14px auto; mix-blend-mode: multiply; }
article figure { margin: 18px 0; }
article figcaption { font-size: 14px; text-align: center; }
article blockquote { margin: 12px 0; padding-left: 14px; border-left: 4px double var(--green); }
article hr { border: 0; border-top: 3px double var(--red); margin: 22px 0; }
.msg { border-top: 3px double var(--red); padding-top: 6px; margin-top: 14px; }
.msg > details > summary { cursor: pointer; list-style: none; }
.msg > details > summary::-webkit-details-marker { display: none; }
.msg > details > summary::before { content: "\\25BE\\00a0"; color: var(--green); }
.msg > details:not([open]) > summary::before { content: "\\25B8\\00a0"; }
.msg .msg { border-top: 0; margin-top: 8px; padding-top: 0; }
.msg p { margin: 4px 0; }
.kids { margin: 6px 0 0 4px; padding-left: 12px; border-left: 2px solid var(--green); }
.reply > summary { cursor: pointer; font-size: 14px; color: var(--red); text-decoration: underline; display: inline-block; }
.reply form { max-width: 440px; }
.msg h3 { color: var(--red); margin: 4px 0; }
.notice { color: var(--red); font-style: italic; }
form input, form textarea { font: inherit; width: 100%; box-sizing: border-box; background: #e8e8e8; border: 2px solid var(--green); padding: 4px 6px; color: var(--ink); }
form button { font: inherit; background: var(--red); color: #e8e8e8; border: 2px solid var(--ink); padding: 3px 16px; cursor: pointer; }
form button:hover { background: var(--green); }
.hp { position: absolute; left: -9999px; height: 0; overflow: hidden; }
.footnote, .footnote-content { font-size: 14px; }
footer { text-align: center; font-size: 13px; padding: 12px; color: #444; }
@media (max-width: 600px) {
  .edge { cursor: default; }
  .frame { padding: 0 20px; }
  .bar { margin: 0 -20px; }
  .edge { width: 18px; }
  .cols { display: block; }
  .side { width: auto; border-right: 0; border-bottom: 7px double var(--red); padding: 4px 0; }
  .side a { display: inline-block; padding: 8px 10px; }
  .main { padding: 12px 4px 20px; }
}

.lang { margin: 8px 0 0; font-size: 14px; }
.lang a { color: var(--green); }
.ann { position: absolute; left: 16px; top: 54px; width: 270px; text-align: left; font-size: 14px; line-height: 1.3; box-sizing: border-box; }
.ann.narrow { position: relative; left: auto; top: auto; width: auto; max-width: 480px; margin: 0 auto 12px; padding: 0 16px; }
.ann summary { cursor: pointer; list-style: none; display: inline-block; padding: 2px 12px; border: 2px solid var(--green); color: var(--green); font-weight: bold; font-size: 17px; background: var(--paper); }
.ann summary::-webkit-details-marker { display: none; }
.annbody { max-height: 460px; overflow-y: auto; padding-top: 8px; }
.ann-item { margin-top: 8px; }
.ann-item p { margin: 4px 0; }
.subtitle { font-style: italic; margin: -4px 0 6px; }
.main h3 { font-size: 18px; color: var(--green); margin: 14px 0 4px; }
.main ul { padding-left: 1.6rem; margin: 4px 0 10px; }
.desc { font-size: 14px; color: #555; }
.stl { font-style: italic; font-size: 15px; color: #555; }
.stl.big { font-size: 18px; margin: 0 0 4px; }
a.footnote-anchor, .footnote-anchor { vertical-align: super; font-size: .7em; line-height: 0; text-decoration: none; font-weight: bold; padding: 0 1px; }
.footnote-number { font-weight: bold; color: var(--green); text-decoration: none; margin-right: 6px; }
.footnote { margin: 6px 0; }
.footnote > * { display: inline; }
.footnote-content p { display: inline; margin: 0; }
.grp > summary, .abox > summary { cursor: pointer; list-style: none; }
.grp > summary::-webkit-details-marker, .abox > summary::-webkit-details-marker { display: none; }
.grp > summary h2, .abox > summary h3 { display: inline; }
.grp > summary::before, .abox > summary::before { content: "\\25BE\\00a0"; color: var(--green); font-size: 14px; }
.grp:not([open]) > summary::before, .abox:not([open]) > summary::before { content: "\\25B8\\00a0"; }
.abox { margin: 10px 0; }
.conejo { display: flex; align-items: center; justify-content: center; gap: 16px; margin: 22px 0 14px; }
.conejo::before, .conejo::after { content: ""; width: 38px; border-top: 3px solid var(--gold); }
.conejo img { width: 80px; height: auto; mix-blend-mode: multiply; }
.ann > * { position: relative; }
.face { display: block; margin: 0 auto 6px; padding: 4px; background: none; border: 0; cursor: pointer; }
.face img { width: 64px; height: auto; display: block; mix-blend-mode: multiply; }
.side.closed { width: 84px; }
.side.closed > a { display: none; }
html.en { filter: invert(1) hue-rotate(180deg); }
html.en img { filter: invert(1) hue-rotate(180deg); }
`;

function page(R, title, body, status = 200) {
  const { L, lang } = R;
  const docTitle = title ? `${title} · ${R.siteTitle}` : R.siteTitle;
  const other = lang === "es" ? "en" : "es";
  const showH2 = title && title !== L.about && title !== L.archivero;
  const html = `<!doctype html>
<html lang="${L.htmlLang}" class="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(docTitle.toLowerCase())}</title>
<meta name="description" content="${esc(R.desc)}">
<link rel="alternate" type="application/rss+xml" title="${esc(R.siteTitle)}" href="${SUBSTACK}/feed">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,600;0,700;1,400;1,600&display=swap" rel="stylesheet">
<style>__CSS__</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="rough" x="-2%" y="-10%" width="104%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="7" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="5"/></filter></svg>
<details class="ann" open><summary>${L.announcements}</summary><div class="annbody">${announcementsHtml(R)}</div></details>
<div class="frame">
<div class="edge l" title="${esc(L.resizeHint)}"></div><div class="edge r" title="${esc(L.resizeHint)}"></div>
<div class="bar"></div>
<div class="head">
<h1><a href="/">${esc(R.siteTitle.toLowerCase())}</a></h1>
<p class="sub">${esc(R.desc.toLowerCase())}</p>
</div>
<div class="scroll"></div>
<div class="cols">
<nav class="side">
<button class="face" type="button" aria-label="${esc(L.menu)}" title="${esc(L.menu)}"><img src="/face.png" alt="" width="64" height="54"></button>
<a href="/">${L.writings}</a>
<a href="/archivero">${L.archivero}</a>
<a href="/mensajes">${L.messages}</a>
<a href="/contacto">${L.about}</a>
<a href="${SUBSTACK}">${L.substack}</a>
</nav>
<main class="main">
${showH2 ? `<h2 style="margin-top:0">${esc(String(title).toLowerCase())}</h2>` : ""}
${body}
</main>
</div>
<div class="scroll"></div>
<div class="bar b"></div>
</div>
<footer><a class="langlink" href="/lang/${other}?back=${encodeURIComponent(R.path)}">${L.langToggle}</a></footer>
<script>
(function () {
  var f = document.querySelector(".frame");
  if (!f) return;
  var ann = document.querySelector("details.ann");
  function narrow() { return innerWidth < 1160; }
  function place() { if (ann) ann.classList.toggle("narrow", narrow()); }
  function apply(w) {
    place();
    if (innerWidth <= 640) { f.style.width = ""; f.style.maxWidth = ""; return; }
    var max = narrow() ? innerWidth - 16 : innerWidth - 620;
    w = Math.max(520, Math.min(w, max));
    f.style.width = w + "px";
    f.style.maxWidth = "none";
  }
  var saved = 760;
  try { saved = +localStorage.getItem("cw") || 760; } catch (e) {}
  apply(saved);
  var side = document.querySelector(".side"), face = document.querySelector(".face");
  if (side && face) {
    try { if (localStorage.getItem("nav") === "0") side.classList.add("closed"); } catch (e) {}
    face.addEventListener("click", function () {
      var c = side.classList.toggle("closed");
      try { localStorage.setItem("nav", c ? "0" : "1"); } catch (e) {}
    });
  }
  document.querySelectorAll(".edge").forEach(function (edge) {
    edge.addEventListener("pointerdown", function (ev) {
      if (innerWidth <= 640) return;
      ev.preventDefault();
      edge.setPointerCapture(ev.pointerId);
      function move(m) { apply(Math.abs(m.clientX - innerWidth / 2) * 2); }
      function up() {
        edge.removeEventListener("pointermove", move);
        edge.removeEventListener("pointerup", up);
        try { localStorage.setItem("cw", parseInt(f.style.width, 10) || ""); } catch (e) {}
      }
      edge.addEventListener("pointermove", move);
      edge.addEventListener("pointerup", up);
    });
  });
  addEventListener("resize", function () { var w = 760; try { w = +localStorage.getItem("cw") || 760; } catch (e) {} apply(w); });
  var d = document.querySelector("details.ann");
  if (d) {
    try { if (localStorage.getItem("ann") === "0") d.open = false; } catch (e) {}
    d.addEventListener("toggle", function () { try { localStorage.setItem("ann", d.open ? "1" : "0"); } catch (e) {} });
  }
})();
</script>
</body>
</html>`.replace("__CSS__", CSS);
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-cache", Vary: "Cookie" },
  });
}
