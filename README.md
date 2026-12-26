# Keyword desk

A cloud app with five tools: documents, keyword research, UX research, design reasoning, and YouTube to text. It collects real data and uses plain rules. No AI service is needed.

- `worker.js`: the engine. It runs on Cloudflare Workers and fetches public pages.
- `public/`: the app. All analysis happens in the browser.
- `supabase.sql`: the private tables for keywords, documents and history.

## Set it up

1. **Supabase:** create a free project. Open SQL Editor, paste `supabase.sql`, and press Run.
2. **Cloudflare:** open Workers & Pages, create an application, and import this repository. Keep the default settings and deploy.
3. **Cloudflare, Settings, Variables and Secrets:** add these four as secrets.
   - `APP_USER`: your username.
   - `APP_PASSWORD`: your password, 12 or more characters. Use one you do not use anywhere else.
   - `SUPABASE_URL`: your project URL.
   - `SUPABASE_SECRET_KEY`: the secret key from Supabase, API Keys. Never put it in this repository.

Without Supabase, keywords, documents and history stay in one browser only.

## What the data is

- Keywords come from Google suggestions. Google does not give search numbers for free, so you add those yourself.
- Rankings come from DuckDuckGo. Google can show a different order.
- Page checks are counts and times read from the page code. Colour and contrast are not checked.

## Privacy

- Nothing opens before you sign in. Five wrong tries a minute are allowed, and then the address must wait.
- Your documents and history go only to your own Supabase project.
- The words and links you research are sent to Google, DuckDuckGo, YouTube, Tranco and the websites being checked. They see the engine's address, not yours.
