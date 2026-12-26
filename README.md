# Keyword desk

A private research app for SEO and design. It has seven tools: documents, ask and think, keyword research, UX research, UI/UX study case, inspiration board, and design reasoning.

- `worker.js`: the engine. It checks the sign-in, fetches public pages and calls the models.
- `public/`: the app. Page checks and keyword rules run in the browser. `rag.js` searches your documents.
- `supabase.sql`: optional private tables for keywords, documents and history.

## How "Ask and think" works

1. Your documents are split by heading. The parts and their vectors stay in your browser.
2. A question is searched by meaning (`bge-m3`) and by exact words (BM25), and the two lists are merged.
3. `bge-reranker-base` picks the best passages. Broad questions also get a map of the whole document.
4. `gpt-oss-120b` reasons over those passages and answers.
5. Each listed proof needs an exact quote. If the quote is not in the source, that proof is removed.
6. If something is missing, it searches once more.
7. An answer that is not high confidence is checked a second time against the sources.

Questions such as "list all the URLs" use an exact scan of every line with that label.

The models run on Cloudflare Workers AI in your own account. The free plan gives 10,000 units a day.

## Set it up on Cloudflare Pages

1. Put everything from `public/` in one folder. Add `worker.js` to it and rename that copy `_worker.js`. Zip the folder.
2. In Cloudflare, open Workers & Pages, create a Pages project and upload the zip.
3. In the project, open Settings, Variables and secrets, and add these as secrets:
   - `APP_USER`: your username.
   - `APP_PASSWORD`: your password, 12 or more characters. Use one you do not use anywhere else.
4. In Settings, Bindings, add Workers AI with the name `AI`.
5. Upload the zip again, because changes start with the next upload.

Never put a password or key in this repository.

**Optional:** to see your work on every device, run `supabase.sql` in a free Supabase project. Then add `SUPABASE_URL` and `SUPABASE_SECRET_KEY` as secrets. Without it, documents and history stay in one browser.

## What the data is

- Keywords come from Google suggestions, with DuckDuckGo as the backup. Google does not give search numbers for free, so you add those yourself.
- Rankings come from DuckDuckGo. Google can show a different order.
- Page checks are counts and times read from the page code. Colour and contrast are not checked.
- A model can be wrong. Check important answers against the quotes shown.

## Privacy

- Nothing opens before you sign in. After five wrong tries in a minute, the address must wait.
- Parts of your documents, reports and questions are sent to Workers AI to be read. Cloudflare says it does not keep them or train on them.
- The words and links you research are sent to Google, DuckDuckGo, Tranco and the websites being checked.
