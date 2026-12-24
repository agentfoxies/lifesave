# Life$ave — real flights, live prices, book direct

Travel comparison for flights, stays, cars and rides — 1,023 airports across
236 countries (all of Egypt, all of the UAE, 61 Canadian airports incl.
Toronto). Live fare prices render **on the site**; booking hands off to
Expedia / Google Flights / the airline's own checkout, where the traveler pays.

## How the live feed works

`GET /api/fares?from=YYZ&to=DXB&depart=2027-01-16&return=2027-01-23&trip=roundtrip&cabin=economy&adults=1`

Provider chain (first with results wins), implemented twice — once as a
Netlify Function (`netlify/functions/fares.mjs`, production) and once as a
local Python server (`server.py`, development):

1. **Amadeus** — real airline inventory. Set `AMADEUS_CLIENT_ID` +
   `AMADEUS_CLIENT_SECRET` (free test keys: <https://developers.amadeus.com>).
   Optional `AMADEUS_ENV=prod` for production inventory.
2. **Travelpayouts / Aviasales** — set `TRAVELPAYOUTS_TOKEN` (free affiliate
   token: <https://partners.travelpayouts.com> → sign up → Tools/API).
   Returns live offers **with a booking deeplink** — the "Book now" button
   goes straight to the partner checkout. Optional `TRAVELPAYOUTS_MARKER`
   for affiliate attribution.
3. **Google Flights live scrape** — no key needed. Works reliably from a
   residential connection (local `server.py`); from datacenter IPs (Netlify)
   Google may rate-limit it, in which case the site automatically falls back
   to dated Expedia/Google/Skyscanner/Kayak booking links — still bookable.

Responses are cached 10 minutes (server-side, and via CDN cache headers).

### Live stays (`/api/hotels`)

`GET /api/hotels?city=Toronto&cityCode=YYZ&checkin=2027-01-07&checkout=2027-01-12&guests=2`

Same pattern: Amadeus Hotel Offers (same keys as flights) → Hotellook
(`HOTELLOOK_TOKEN`, free affiliate token with booking deeplinks) → dated
Booking.com/Agoda/Expedia/Hotels.com live-search links. Implemented in
`netlify/functions/hotels.mjs` and `server.py` (`/api/hotels`).

## Run locally

```bash
pip install -r requirements.txt
python3 server.py          # http://localhost:3000  (site + live feed)
```

## Deploy to Netlify via GitHub (recommended)

GitHub stores the code; Netlify builds/serves it and runs the function.

```bash
cd LifeSave-Website
git init
git add .
git commit -m "Life$ave: worldwide planner + live fare feed"
# create the repo and push (either command works):
gh repo create lifesave --public --source=. --push
# …or create an empty repo at github.com/new, then:
git remote add origin https://github.com/<YOUR-USERNAME>/lifesave.git
git push -u origin main
```

Then in Netlify: **Add new site → Import an existing project → GitHub** →
pick the repo. Settings are auto-detected from `netlify.toml`
(publish `.`, functions `netlify/functions`, `/api/fares` redirect).
Every push redeploys automatically.

### Environment variables (optional, for the reliable live feed)

Netlify → Site settings → Environment variables:

| Variable | Where to get it | Effect |
|---|---|---|
| `TRAVELPAYOUTS_TOKEN` | partners.travelpayouts.com (free) | Live Aviasales prices + book deeplinks on Netlify |
| `TRAVELPAYOUTS_MARKER` | same dashboard | Your affiliate marker |
| `AMADEUS_CLIENT_ID` / `AMADEUS_CLIENT_SECRET` | developers.amadeus.com (free) | Live airline inventory |
| `AMADEUS_ENV` | `prod` when ready | Use production Amadeus API |
| `HOTELLOOK_TOKEN` | hotellook.com partner program (free) | Live hotel prices + booking deeplinks on Netlify |

Without any keys the site still works everywhere: curated deals, worldwide
planner, weather/currency, and dated booking links to Expedia/Google/
Skyscanner/Kayak/airlines for every route.

## Notes on honesty

- Life$ave is new: it has **no customer reviews yet** and says so on the site.
- Prices on cards are provider-listed; the bookable live price is always
  confirmed on the partner/airline page where payment happens.
- Weather: Open-Meteo. Currency: ExchangeRate-API. Airports: open MWGG dataset.
