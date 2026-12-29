# Visitor counting (analytics)

The game counts visitors with **Counter** (counter.dev): free, open source, no cookies, no cookie banner, no personal data.

- **Site id (`data-id` in `index.html`):** `89c5d09c-09a4-4416-8487-97cb44e10d5c`
- **Counter account:** `flip-the-rule`
- **Dashboard:** `https://counter.dev/dashboard.html?user=flip-the-rule&token=<token>` — the token and the account password are in the Instinct vault, entry **"Counter.dev — FLIP THE RULE analytics"**.
- **Where it loads:** the last `<script>` in `index.html`, injected only on `window.load`, so it never blocks first paint.
- **Offline:** `sw.js` skips cross-origin requests, so the service worker never caches or substitutes the analytics script; the game works exactly as before offline.

## Changing or removing it

- To stop counting: delete the "Counter (counter.dev)" `<script>` block at the end of `index.html` and bump the cache hash.
- **Bump the cache hash** whenever `index.html` or `sw.js` changes: set a new value in `CACHE` in `sw.js` and in the `sw.js?v=` query in `index.html` (both must match), then commit both files.
