# Keyword desk

A cloud app with four tools: keyword research, UX research, design reasoning, and YouTube to text. It collects real data and uses plain rules. No AI service is needed.

- `worker.js`: the engine. It runs on Cloudflare Workers and fetches public pages.
- `public/`: the app. All analysis happens in the browser.
- `supabase.sql`: the table for saved keywords.

## Set it up

1. **Supabase:** create a free project. Open SQL Editor, paste `supabase.sql`, and press Run.
2. **Cloudflare:** open Workers & Pages, create an application, and import this repository. Keep the default settings and deploy.
3. **Cloudflare, Settings, Variables and Secrets:** add these three as secrets.
   - `ACCESS_CODE`: a long code you choose. The app asks for it once on each device.
   - `SUPABASE_URL`: your project URL.
   - `SUPABASE_SECRET_KEY`: the secret key from Supabase, API Keys. Never put it in this repository.

Without Supabase, saved keywords stay in one browser only.

## What the data is

- Keywords come from Google suggestions. Google does not give search numbers for free, so you add those yourself.
- Rankings come from DuckDuckGo. Google can show a different order.
- Page checks are counts and times read from the page code. Colour and contrast are not checked.
