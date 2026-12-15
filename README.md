# calibán de las letras

A small Cloudflare Worker that reads the Substack feed (https://acaliz.substack.com/feed) and shows it as a plain text site. Write and publish on Substack; new posts appear here within about 10 minutes.

- `src/index.js`: the whole site (routes, feed parsing, page styling).
- `wrangler.jsonc`: Worker config (name `caliban`).

Deploy: `npm install && npx wrangler login && npx wrangler deploy`, or connect this repo under Workers > caliban > Settings > Builds in Cloudflare so every push to `main` deploys.
