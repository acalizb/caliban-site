import { ANNOUNCEMENTS } from "./announcements.js";
import { ARCHIVERO } from "./archivero.js";
import { ETIQUETAS } from "./etiquetas.js";
import { SUBSTACK_COMENTARIOS } from "./substack-comentarios.js";

// calibán de las letras: a plain website that mirrors the Substack feed.
// Substack stays the place to write; this site reads /feed and re-renders it.
// Spanish by default; /lang/en switches to English (cookie) with inverted colors.

const SUBSTACK = "https://acaliz.substack.com";
const CACHE_SECONDS = 600; // new posts show up within ~10 minutes
const CODEX_PDF = "https://www.uwosh.edu/faculty_staff/cortes/classes/Spring%202011/364/Codice%20Borgia/Codice%20Borgia.pdf";

const STR = {
  es: {
    htmlLang: "es",
    writings: "escritos", archivero: "archivero", messages: "mensajes", about: "contacto", discussion: "discusión", reply: "responder", substack: "substack", search: "buscar", searchTitle: "búsqueda", noResults: "no se encontró nada.",
    subscribe: "suscribirse", subscribeIntro: "recibe los escritos por correo. la suscripción se hace a través de substack.", email: "correo", subscribeBtn: "suscribirme",
    share: "compartir", copyLink: "copiar enlace", copied: "copiado", fromSubstack: "de substack",
    tagsH: "etiquetas", authorsH: "autores", languagesH: "idiomas", topicsH: "temas", langNames: { es: "español", en: "inglés" },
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
    writings: "writings", archivero: "archive", messages: "messages", about: "contact", discussion: "discussion", reply: "reply", substack: "substack", search: "search", searchTitle: "search", noResults: "nothing found.",
    subscribe: "subscribe", subscribeIntro: "get the writings by email. the subscription is handled through substack.", email: "email", subscribeBtn: "subscribe",
    share: "share", copyLink: "copy link", copied: "copied", fromSubstack: "from substack",
    tagsH: "tags", authorsH: "authors", languagesH: "languages", topicsH: "topics", langNames: { es: "spanish", en: "english" },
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
  async scheduled(event, env, ctx) {
    ctx.waitUntil(refreshComments(env, `${(env && env.FEED_URL) || SUBSTACK + "/feed"}`, ctx));
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const feedUrl = (env && env.FEED_URL) || `${SUBSTACK}/feed`;
    const lang = getLang(request);

    if (url.hostname === "www.acb-letras.com") {
      return Response.redirect(`https://acb-letras.com${url.pathname}${url.search}`, 301);
    }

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
    if (path === "/archivero") return page(R, R.L.archivero, await archiveroBody(R, ctx));
    if (path === "/suscribirse") return page(R, R.L.subscribe, subscribeBody(R, url));
    if (path === "/buscar") {
      if (feedError) return page(R, "", `<p>${R.L.unavailable}</p>`, 503);
      return page(R, R.L.searchTitle, searchBody(R, url.searchParams.get("q") || ""));
    }

    if (feedError) return page(R, "", `<p>${R.L.unavailable}</p>`, 503);
    if (path === "/") return page(R, null, indexBody(R));

    const m = path.match(/^\/p\/([a-z0-9-]+)$/i);
    if (m) {
      const post = feed.items.find((i) => i.slug === m[1]);
      if (post) return page(R, post.title, await postBody(R, post, env, url, ctx));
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

async function fetchJson(url, ctx, ttl) {
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const key = new Request(url);
  const staleKey = new Request(url + (url.includes("?") ? "&" : "?") + "stale=1");
  let res = cache ? await cache.match(key) : null;
  if (!res) {
    let up = null;
    try {
      up = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; caliban-site/1.0)", Accept: "application/json" } });
    } catch (e) { up = null; }
    if (up && up.ok) {
      const body = await up.text();
      res = new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${ttl}` } });
      if (cache) {
        const long = new Response(body, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=2592000" } });
        const p = Promise.all([cache.put(key, res.clone()), cache.put(staleKey, long)]);
        ctx && ctx.waitUntil ? ctx.waitUntil(p) : await p;
      }
    } else {
      // Substack throttled or failed: serve the last good copy if there is one,
      // and remember the failure briefly so we don't hammer them.
      const stale = cache ? await cache.match(staleKey) : null;
      if (!stale) throw new Error(`http ${up ? up.status : "net"}`);
      res = stale;
      if (cache) {
        const p = cache.put(key, new Response(await stale.clone().text(), { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=120" } }));
        ctx && ctx.waitUntil ? ctx.waitUntil(p) : await p;
      }
    }
  }
  return JSON.parse(await res.text());
}

async function getMeta(slug, ctx) {
  try {
    const j = await fetchJson(`${SUBSTACK}/api/v1/posts/${encodeURIComponent(slug)}`, ctx, 3600);
    return { id: j.id || null, tags: (j.postTags || []).filter((t) => !t.hidden).map((t) => t.name) };
  } catch {
    return { id: null, tags: [] };
  }
}

async function getSubComments(slug, env) {
  try {
    const d = await getDb(env);
    const row = await d.prepare("SELECT data FROM sbcache WHERE slug = ?").bind(slug).first();
    if (row) { const arr = JSON.parse(row.data); arr.src = "d1"; return arr; }
  } catch {}
  const snap = (SUBSTACK_COMENTARIOS[slug] || []).slice();
  try {
    const st = await (await getDb(env)).prepare("SELECT data, updated_at FROM sbcache WHERE slug = '_status'").first();
    snap.src = st ? `snapshot cron=${st.data} at ${new Date(st.updated_at).toISOString()}` : "snapshot cron=never";
  } catch {}
  return snap;
}

const slimC = (c) => ({ name: c.name || "", date: c.date, body: c.body || "", deleted: !!c.deleted, children: (c.children || []).map(slimC) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJsonRetry(url) {
  for (let n = 0; n < 4; n++) {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; caliban-site/1.0)", Accept: "application/json" } });
    if (r.ok) return r.json();
    if (r.status !== 429 && r.status < 500) throw new Error(`http ${r.status}`);
    await sleep(4000 * (n + 1));
  }
  throw new Error("throttled");
}

// Weekly cron: copy the public Substack comments into D1 (Substack throttles ad-hoc requests).
async function refreshComments(env, feedUrl, ctx) {
  const d = await getDb(env);
  const feed = await getFeed(feedUrl, ctx);
  let ok = 0, fail = 0, lastErr = "";
  const WEEK = 6.5 * 24 * 3600 * 1000;
  for (const post of feed.items) {
    try {
      const have = await d.prepare("SELECT updated_at FROM sbcache WHERE slug = ?").bind(post.slug).first();
      if (have && Date.now() - have.updated_at < WEEK) { ok++; continue; }
      const meta = await getJsonRetry(`${SUBSTACK}/api/v1/posts/${encodeURIComponent(post.slug)}`);
      const j = await getJsonRetry(`${SUBSTACK}/api/v1/post/${meta.id}/comments?token=&all_comments=true&sort=best_first`);
      await d.prepare("INSERT INTO sbcache (slug, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(slug) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at")
        .bind(post.slug, JSON.stringify((j.comments || []).map(slimC)), Date.now()).run();
      ok++;
    } catch (e) {
      fail++;
      lastErr = String(e).slice(0, 80);
    }
    await sleep(3000);
  }
  await d.prepare("INSERT INTO sbcache (slug, data, updated_at) VALUES ('_status', ?, ?) ON CONFLICT(slug) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at")
    .bind(JSON.stringify({ ok, fail, lastErr }), Date.now()).run();
}

function tagsFor(slug, substackTags) {
  const m = ETIQUETAS[slug] || {};
  return { autores: m.autores || [], idiomas: m.idiomas || [], temas: substackTags || [] };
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
        env.DB.prepare("CREATE TABLE IF NOT EXISTS sbcache (slug TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL)"),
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

function commentsHtml(R, scope, rows, back, err, imported = "", formLast = false) {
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
${formLast ? "" : notice + commentForm(R, scope, back, 0)}
${list}
${imported}
${formLast ? notice + commentForm(R, scope, back, 0) : ""}
</section>`;
}

function importedHtml(R, list) {
  const count = (l) => l.reduce((n, c) => n + (c.deleted ? 0 : 1) + count(c.children || []), 0);
  const total = count(list);
  if (!total) return "";
  const node = (c) => {
    const kids = (c.children || []).filter((k) => !k.deleted || (k.children || []).length);
    const name = c.deleted ? "—" : esc(c.name || "");
    const body = c.deleted ? "" : esc(c.body || "").replace(/\r?\n/g, "<br>");
    return `<div class="msg"><details open><summary class="meta"><b>${name}</b> · ${fmtDate(new Date(c.date), R.L)}</summary><p>${body}</p>${kids.length ? `<div class="kids">${kids.map(node).join("")}</div>` : ""}</details></div>`;
  };
  const top = list.filter((c) => !c.deleted || (c.children || []).length);
  return `<!-- sbc ${list.src || "snapshot"} -->` + `<details class="sbc" open><summary><b>${R.L.fromSubstack} (${total})</b></summary>${top.map(node).join("")}</details>`;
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

async function archiveroBody(R, ctx) {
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
  // tags: authors and languages (manual) + Substack topics
  if (feed?.items?.length) {
    const metas = await Promise.all(feed.items.map((i) => getMeta(i.slug, ctx)));
    const kinds = { autores: new Map(), idiomas: new Map(), temas: new Map() };
    feed.items.forEach((i, n) => {
      const t = tagsFor(i.slug, metas[n].tags);
      for (const k of Object.keys(kinds)) {
        for (const name of t[k]) {
          const label = k === "idiomas" ? (L.langNames[name] || name) : name.toLowerCase();
          if (!kinds[k].has(label)) kinds[k].set(label, []);
          kinds[k].get(label).push(i);
        }
      }
    });
    const heads = { autores: L.authorsH, idiomas: L.languagesH, temas: L.topicsH };
    let inner = "";
    for (const k of ["autores", "idiomas", "temas"]) {
      if (!kinds[k].size) continue;
      const items = [...kinds[k].entries()].sort((a, b) => a[0].localeCompare(b[0], lang)).map(([label, posts]) =>
        `<li><b>${esc(label)}</b> — ${posts.map((i) => `<a href="/p/${esc(i.slug)}"><i>${esc(i.title.toLowerCase())}</i></a>`).join(", ")}</li>`).join("\n");
      inner += `<details class="abox" open><summary><h3>${heads[k]}</h3></summary><ul>${items}</ul></details>`;
    }
    if (inner) html += bunny + `<details class="grp" open><summary><h2>${L.tagsH}</h2></summary>${inner}</details>`;
  }
  return html;
}

function subscribeBody(R, url) {
  const L = R.L;
  return `<p>${L.subscribeIntro}</p>
<form method="post" action="${SUBSTACK}/api/v1/free?nojs=true">
<input type="hidden" name="first_url" value="${esc(url.origin + "/suscribirse")}">
<input type="hidden" name="first_referrer" value="">
<input type="hidden" name="current_url" value="${esc(url.origin + "/suscribirse")}">
<input type="hidden" name="current_referrer" value="">
<input type="hidden" name="source" value="subscribe-page">
<p><label>${L.email}<br><input type="email" name="email" required autocomplete="email"></label></p>
<p><button type="submit">${L.subscribeBtn}</button></p>
</form>`;
}

const norm = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function searchBody(R, q) {
  const { L, feed } = R;
  q = q.trim().slice(0, 100);
  const form = `<form class="bigsearch" method="get" action="/buscar"><p><input name="q" value="${esc(q)}" placeholder="${L.search}" maxlength="100"> <button type="submit">${L.search}</button></p></form>`;
  if (!q) return form;
  const nq = norm(q);
  const out = [];
  for (const i of feed.items) {
    const text = decode(i.html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
    const inTitle = norm(i.title + " " + i.subtitle).includes(nq);
    const pos = norm(text).indexOf(nq);
    if (!inTitle && pos < 0) continue;
    let snip = "";
    if (pos >= 0) {
      const a = Math.max(0, pos - 60);
      snip = (a > 0 ? "…" : "") + text.slice(a, pos + q.length + 80) + "…";
    }
    out.push(`<li><a href="/p/${esc(i.slug)}"><i>${esc(i.title.toLowerCase())}</i></a> <span class="date">— ${fmtDate(i.date, L)}</span>${snip ? `<br><span class="stl">${esc(snip)}</span>` : ""}</li>`);
  }
  return form + (out.length ? `<ul>${out.join("\n")}</ul>` : `<p class="meta">${L.noResults}</p>`);
}

async function postBody(R, post, env, url, ctx) {
  const L = R.L;
  const content = await cleanContent(post.html);
  const rows = await getMessages(env, `p:${post.slug}`);
  const meta = await getMeta(post.slug, ctx);
  const imported = importedHtml(R, await getSubComments(post.slug, env));
  const comments = commentsHtml(R, `p:${post.slug}`, rows, `/p/${post.slug}`, url.searchParams.get("e"), imported, true);
  const tg = tagsFor(post.slug, meta.tags);
  const allTags = [...new Set([...tg.autores, ...tg.idiomas.map((c) => R.L.langNames[c] || c), ...tg.temas].map((t) => t.toLowerCase()))];
  const tagLine = allTags.length ? `<p class="meta tagline">${R.L.tagsH}: ${allTags.map(esc).join(", ")}</p>` : "";
  const shareUrl = `${url.origin}/p/${post.slug}`;
  const eu = encodeURIComponent(shareUrl), et = encodeURIComponent(post.title);
  const share = `<p class="meta share">${R.L.share}: <a href="#" data-copy="${esc(shareUrl)}" data-done="${R.L.copied}">${R.L.copyLink}</a> · <a href="mailto:?subject=${et}&amp;body=${eu}">email</a> · <a href="https://wa.me/?text=${et}%20${eu}" target="_blank" rel="noopener">whatsapp</a> · <a href="https://twitter.com/intent/tweet?text=${et}&amp;url=${eu}" target="_blank" rel="noopener">x</a> · <a href="https://www.facebook.com/sharer/sharer.php?u=${eu}" target="_blank" rel="noopener">facebook</a></p>`;
  return `
${post.subtitle ? `<p class="stl big">${esc(post.subtitle)}</p>` : ""}
<p class="meta">${fmtDate(post.date, L)}</p>
<article>
${content}
</article>
<hr class="gold">
${comments}
<hr class="gold">
<p class="meta">— <a href="${esc(post.link)}">${L.readOnSubstack}</a> · <a href="${esc(post.link)}/comments">${L.commentsOnSubstack}</a> · <a href="/">${L.allWritings}</a></p>
${share}
${tagLine ? `<hr class="gold">${tagLine}` : ""}`;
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
.edge { position: absolute; top: 0; bottom: 0; width: 22px; cursor: ew-resize; touch-action: none; z-index: 3; background: transparent; }
.edge.l { left: 0; } .edge.r { right: 0; }
.bar { height: 24px; margin: 0 -24px; }
.frame::after { content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 2;
  box-shadow: inset 0 0 0 3px var(--ink), inset 0 0 0 10px var(--green), inset 0 0 0 12px var(--ink), inset 0 0 0 19px var(--green), inset 0 0 0 22px var(--ink); }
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
.msg { margin-top: 12px; font-size: 15px; line-height: 1.3; }
hr.gold { border: 0; border-top: 2px solid var(--gold); margin: 22px 0 14px; }
.msg > details > summary { cursor: pointer; list-style: none; }
.msg > details > summary::-webkit-details-marker { display: none; }
.msg > details > summary::before { content: "\\25BE\\00a0"; color: var(--green); }
.msg > details:not([open]) > summary::before { content: "\\25B8\\00a0"; }
.msg .msg { margin-top: 8px; }
.msg p { margin: 4px 0; }
.search { margin: 0 12px 6px; }
.search input { width: 100%; box-sizing: border-box; font: inherit; font-size: 14px; background: #e8e8e8; border: 2px solid var(--green); padding: 2px 6px; color: var(--ink); }
.side.closed .search { display: none; }
.bigsearch input { width: 70%; }
.tagline, .share { margin: 2px 0; }
.sbc { margin-top: 16px; font-size: 15px; }
.sbc > summary { cursor: pointer; }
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
  .frame::after { box-shadow: inset 0 0 0 3px var(--ink), inset 0 0 0 8px var(--green), inset 0 0 0 10px var(--ink), inset 0 0 0 15px var(--green), inset 0 0 0 18px var(--ink); }
  .cols { display: block; }
  .side { width: auto; border-right: 0; border-bottom: 7px double var(--red); padding: 4px 0; }
  .side a { display: inline-block; padding: 8px 10px; }
  .main { padding: 12px 4px 20px; }
}

.lang { margin: 8px 0 0; font-size: 14px; }
.lang a { color: var(--green); }
.ann { position: absolute; left: 16px; top: 54px; width: 270px; text-align: left; font-size: 14px; line-height: 1.3; box-sizing: border-box; }
.ann > .annedge { position: absolute; top: 0; bottom: 0; right: -6px; width: 12px; cursor: ew-resize; touch-action: none; }
.ann:not([open]) .annedge { display: none; }
.ann:not([open]) { width: auto; }
.ann.narrow .annedge { display: none; }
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
a.footnote-anchor, .footnote-anchor { vertical-align: super; font-size: .5em; line-height: 0; text-decoration: none; font-weight: bold; padding: 0 1px; }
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
<details class="ann" open><summary>${L.announcements}</summary><div class="annbody">${announcementsHtml(R)}</div><div class="annedge" title="${esc(L.resizeHint)}"></div></details>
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
<form class="search" method="get" action="/buscar"><input name="q" placeholder="${esc(L.search)}" aria-label="${esc(L.search)}" maxlength="100"></form>
<a href="/">${L.writings}</a>
<a href="/archivero">${L.archivero}</a>
<a href="/mensajes">${L.messages}</a>
<a href="/contacto">${L.about}</a>
<a href="/suscribirse">${L.subscribe}</a>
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
  var MINW = 120, annPref = 270;
  function narrow() { return innerWidth < 1160; }
  var st = { l: null, w: 760 };
  try {
    st.w = +localStorage.getItem("cw") || 760;
    var sl = localStorage.getItem("cl"); if (sl !== null && sl !== "") st.l = +sl;
    var aw = +localStorage.getItem("aw"); if (aw) annPref = Math.max(MINW, Math.min(aw, 420));
  } catch (e) {}
  function annOpen() { return ann && ann.open; }
  // Leftmost the frame can go: the announcements box shrinks as the frame closes in on it, down to MINW.
  function minL() { return narrow() || !ann ? 8 : (annOpen() ? 16 + MINW : 16 + 110) + 24; }
  function layout() {
    if (ann) ann.classList.toggle("narrow", narrow());
    if (innerWidth <= 640) { f.style.width = ""; f.style.maxWidth = ""; f.style.marginLeft = ""; f.style.marginRight = ""; if (ann) ann.style.width = ""; return; }
    var w = Math.max(520, Math.min(st.w, innerWidth - 16 - minL()));
    var l = st.l === null ? (innerWidth - w) / 2 : st.l;
    l = Math.max(minL(), Math.min(l, innerWidth - 16 - w));
    f.style.marginLeft = l + "px"; f.style.marginRight = "0";
    f.style.width = w + "px"; f.style.maxWidth = "none";
    if (ann) ann.style.width = narrow() || !annOpen() ? "" : Math.max(MINW, Math.min(annPref, l - 40)) + "px";
    return [l, w];
  }
  var annEdge = document.querySelector(".annedge");
  if (annEdge) annEdge.addEventListener("pointerdown", function (ev) {
    ev.preventDefault();
    annEdge.setPointerCapture(ev.pointerId);
    function mv(m) {
      annPref = Math.max(MINW, Math.min(m.clientX - 16, 420));
      var cur = layout();
      if (cur && cur[0] < annPref + 40) { st.l = annPref + 40; layout(); }
    }
    function up2() {
      annEdge.removeEventListener("pointermove", mv); annEdge.removeEventListener("pointerup", up2);
      try { localStorage.setItem("aw", annPref); localStorage.setItem("cw", Math.round(st.w)); localStorage.setItem("cl", st.l === null ? "" : Math.round(st.l)); } catch (e) {}
    }
    annEdge.addEventListener("pointermove", mv); annEdge.addEventListener("pointerup", up2);
  });
  if (ann) ann.addEventListener("toggle", function () { layout(); });
  layout();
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
      var cur = layout() || [0, 760], right = cur[0] + cur[1];
      function move(m) {
        var x = m.clientX;
        if (edge.classList.contains("l")) {
          var l = Math.max(minL(), Math.min(x, right - 520));
          st.l = l; st.w = right - l;
        } else {
          st.l = cur[0]; st.w = Math.max(520, Math.min(x - cur[0], innerWidth - 16 - cur[0]));
        }
        layout();
      }
      function up() {
        edge.removeEventListener("pointermove", move);
        edge.removeEventListener("pointerup", up);
        try { localStorage.setItem("cw", Math.round(st.w)); localStorage.setItem("cl", st.l === null ? "" : Math.round(st.l)); } catch (e) {}
      }
      edge.addEventListener("pointermove", move);
      edge.addEventListener("pointerup", up);
    });
  });
  addEventListener("resize", layout);
  document.addEventListener("click", function (ev) {
    var c = ev.target.closest && ev.target.closest("[data-copy]");
    if (!c) return;
    ev.preventDefault();
    var done = c.getAttribute("data-done"), old = c.textContent;
    try { navigator.clipboard.writeText(c.getAttribute("data-copy")); c.textContent = done; setTimeout(function () { c.textContent = old; }, 1500); } catch (e) {}
  });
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
