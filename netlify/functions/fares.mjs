/* ==========================================================================
   Life$ave — live fare feed (Netlify Function)
   GET /api/fares?from=YYZ&to=DXB&depart=2027-01-16&return=2027-01-23
       &trip=roundtrip&cabin=economy&adults=1

   Provider chain (first one with results wins):
   1. Amadeus flight offers   — env AMADEUS_CLIENT_ID / AMADEUS_CLIENT_SECRET
                                (free keys: developers.amadeus.com)
   2. Travelpayouts/Aviasales — env TRAVELPAYOUTS_TOKEN
                                (free affiliate token: partners.travelpayouts.com)
                                Returns real offers + a deeplink to book/pay.
   3. Google Flights live     — no key needed; scraped server-side with a
                                browser UA and parsed from the ds:1 payload.
                                May be rate-limited from datacenter IPs, in
                                which case the site falls back to dated links.

   Booking/payment always happens on the provider/airline site.
   ========================================================================== */

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";

const cache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;
let amadeusToken = null;
let amadeusTokenAt = 0;

function json(statusCode, obj) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, s-maxage=600, max-age=60",
    },
    body: JSON.stringify(obj),
  };
}

function isoDatePlus(d) {
  return d.toISOString().slice(0, 10);
}

function parseGooglePayload(html) {
  const scripts = [...html.matchAll(/<script[^>]*>(.*?)<\/script>/gs)].map((m) => m[1]);
  const main = scripts.find((s) => s.includes("key: 'ds:1'"));
  if (!main) throw new Error("fare payload not found");
  const after = main.split("data:")[1];
  const dataStr = after.slice(0, after.lastIndexOf(","));
  const payload = JSON.parse(dataStr);
  const airlineNames = new Map();
  try {
    for (const [code, name] of payload[7][1][1] || []) airlineNames.set(code, name);
  } catch { /* names optional */ }
  const groups = payload && payload[3] && payload[3][0];
  if (!Array.isArray(groups)) return [];
  const pair = (v) => {
    const a = Array.isArray(v) ? v : [];
    return `${String(a[0] || 0).padStart(2, "0")}:${String(a[1] || 0).padStart(2, "0")}`;
  };
  const dateOf = (v) => {
    if (!Array.isArray(v) || v.length < 3) return "";
    return `${v[0]}-${String(v[1]).padStart(2, "0")}-${String(v[2]).padStart(2, "0")}`;
  };
  return groups
    .map((k) => {
      const flight = k[0];
      const price = k[1] && k[1][0] && k[1][0][1];
      if (typeof price !== "number") return null;
      const airlines = (flight[1] || []).map((c) => airlineNames.get(c) || c);
      const legs = (flight[2] || []).map((s) => ({
        from: s[3], to: s[6],
        departDate: dateOf(s[20]), departTime: pair(s[8]),
        arriveDate: dateOf(s[21]), arriveTime: pair(s[10]),
        durationMin: s[11] || 0,
      }));
      return {
        price, currency: "USD", airlines, legs,
        durationMin: legs.reduce((a, l) => a + (l.durationMin || 0), 0),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.price - b.price)
    .slice(0, 6);
}

import { execFile } from "node:child_process";

function fetchViaCurl(url) {
  return new Promise((resolve, reject) => {
    execFile("curl", ["-s", "-m", "40", "-A", UA, "-H", "Accept-Language: en-US,en;q=0.9", url],
      { timeout: 45000, maxBuffer: 8 * 1024 * 1024 },
      (err, stdout) => (err ? reject(err) : resolve(stdout)));
  });
}

async function faresFromGoogle({ from, to, depart, ret, trip, cabin, adults }) {
  const cabinLabel = { economy: "Economy", premium: "Premium economy", business: "Business", first: "First" }[cabin] || "Economy";
  const pretty = (iso) => {
    const d = new Date(`${iso}T12:00:00`);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };
  let q = `Flights from ${from} to ${to} departing ${pretty(depart)}`;
  if (trip === "roundtrip" && ret) q += ` returning ${pretty(ret)}`;
  q += ` for ${adults} adult${adults > 1 ? "s" : ""} in ${cabinLabel}`;
  const url = `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}&hl=en&gl=US&curr=USD`;
  // curl first: its TLS/browser profile reliably gets the full data page.
  // Plain Node fetch often receives a JS shell instead (no ds:1 payload).
  try {
    const html = await fetchViaCurl(url);
    return parseGooglePayload(html);
  } catch (curlErr) {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9", Accept: "text/html,application/xhtml+xml" },
    });
    if (!res.ok) throw new Error(`google ${res.status}`);
    return parseGooglePayload(await res.text());
  }
}

async function faresFromTravelpayouts({ from, to, depart, ret, trip, adults }) {
  const token = process.env.TRAVELPAYOUTS_TOKEN;
  if (!token) throw new Error("no token");
  const params = new URLSearchParams({
    origin: from, destination: to, departure_at: depart,
    adults: String(adults), children: "0", infants: "0",
    currency: "usd", sorting: "price", limit: "8", token,
  });
  if (trip === "roundtrip" && ret) params.set("return_at", ret);
  if (process.env.TRAVELPAYOUTS_MARKER) params.set("marker", process.env.TRAVELPAYOUTS_MARKER);
  const res = await fetch(`https://api.travelpayouts.com/aviasales/v3/prices_for_dates?${params}`);
  if (!res.ok) throw new Error(`travelpayouts ${res.status}`);
  const json = await res.json();
  const rows = Array.isArray(json.data) ? json.data : [];
  return rows
    .map((r) => {
      const dep = new Date(r.departure_at);
      const arr = new Date(dep.getTime() + (Number(r.duration) || 0) * 60000);
      const leg = {
        from, to,
        departDate: isoDatePlus(dep), departTime: `${String(dep.getUTCHours()).padStart(2, "0")}:${String(dep.getUTCMinutes()).padStart(2, "0")}`,
        arriveDate: isoDatePlus(arr), arriveTime: `${String(arr.getUTCHours()).padStart(2, "0")}:${String(arr.getUTCMinutes()).padStart(2, "0")}`,
        durationMin: Number(r.duration) || 0,
      };
      return {
        price: Number(r.price), currency: "USD",
        airlines: [r.airline].filter(Boolean),
        legs: [leg], durationMin: leg.durationMin,
        bookUrl: r.deeplink || undefined,
      };
    })
    .filter((f) => Number.isFinite(f.price))
    .sort((a, b) => a.price - b.price)
    .slice(0, 6);
}

async function getAmadeusToken() {
  if (amadeusToken && Date.now() - amadeusTokenAt < 25 * 60 * 1000) return amadeusToken;
  const base = process.env.AMADEUS_ENV === "prod" ? "https://api.amadeus.com" : "https://test.api.amadeus.com";
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: process.env.AMADEUS_CLIENT_ID,
    client_secret: process.env.AMADEUS_CLIENT_SECRET,
  });
  const res = await fetch(`${base}/v1/security/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) throw new Error(`amadeus auth ${res.status}`);
  const json = await res.json();
  amadeusToken = json.access_token;
  amadeusTokenAt = Date.now();
  return amadeusToken;
}

function isoDurationToMin(iso) {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?/.exec(iso || "");
  if (!m) return 0;
  return Number(m[1] || 0) * 60 + Number(m[2] || 0);
}

async function faresFromAmadeus({ from, to, depart, ret, trip, adults }) {
  if (!process.env.AMADEUS_CLIENT_ID || !process.env.AMADEUS_CLIENT_SECRET) throw new Error("no amadeus keys");
  const base = process.env.AMADEUS_ENV === "prod" ? "https://api.amadeus.com" : "https://test.api.amadeus.com";
  const token = await getAmadeusToken();
  const params = new URLSearchParams({
    originLocationCode: from, destinationLocationCode: to,
    departureDate: depart, adults: String(adults),
    currencyCode: "USD", max: "6",
  });
  if (trip === "roundtrip" && ret) params.set("returnDate", ret);
  const res = await fetch(`${base}/v2/shopping/flight-offers?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`amadeus ${res.status}`);
  const json = await res.json();
  const offers = Array.isArray(json.data) ? json.data : [];
  return offers
    .map((o) => {
      const legs = [];
      const codes = new Set();
      for (const itin of o.itineraries || []) {
        for (const seg of itin.segments || []) {
          codes.add(seg.carrierCode);
          legs.push({
            from: seg.departure.iataCode, to: seg.arrival.iataCode,
            departDate: (seg.departure.at || "").slice(0, 10),
            departTime: (seg.departure.at || "").slice(11, 16),
            arriveDate: (seg.arrival.at || "").slice(0, 10),
            arriveTime: (seg.arrival.at || "").slice(11, 16),
            durationMin: isoDurationToMin(seg.duration),
          });
        }
      }
      return {
        price: Math.round(Number(o.price && o.price.total) || 0),
        currency: (o.price && o.price.currency) || "USD",
        airlines: [...codes],
        legs,
        durationMin: legs.reduce((a, l) => a + l.durationMin, 0),
      };
    })
    .filter((f) => f.price > 0)
    .slice(0, 6);
}

export async function handler(event) {
  const qs = event.queryStringParameters || {};
  const from = String(qs.from || "").toUpperCase();
  const to = String(qs.to || "").toUpperCase();
  const depart = String(qs.depart || "");
  const ret = String(qs.return || "");
  const trip = qs.trip === "oneway" ? "oneway" : "roundtrip";
  const cabin = String(qs.cabin || "economy");
  const adults = Math.max(1, Math.min(9, parseInt(qs.adults || "1", 10) || 1));

  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to) || !/^\d{4}-\d{2}-\d{2}$/.test(depart)) {
    return json(400, { error: "invalid params", fares: [] });
  }

  const key = [from, to, depart, ret, trip, cabin, adults].join("|");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return json(200, hit.payload);

  const opts = { from, to, depart, ret, trip, cabin, adults };
  const attempts = [];
  if (process.env.AMADEUS_CLIENT_ID && process.env.AMADEUS_CLIENT_SECRET) {
    attempts.push({ fn: faresFromAmadeus, source: "Amadeus (airline inventory)" });
  }
  if (process.env.TRAVELPAYOUTS_TOKEN && cabin === "economy") {
    attempts.push({ fn: faresFromTravelpayouts, source: "Travelpayouts / Aviasales (live)" });
  }
  attempts.push({ fn: faresFromGoogle, source: "Google Flights (live feed)" });

  let lastError = "no fares";
  for (const attempt of attempts) {
    try {
      const fares = await attempt.fn(opts);
      if (fares && fares.length) {
        const payload = {
          from, to, depart, return: ret, trip, cabin, adults,
          currency: "USD", fetchedAt: Math.floor(Date.now() / 1000),
          source: attempt.source, fares,
        };
        cache.set(key, { at: Date.now(), payload });
        return json(200, payload);
      }
      lastError = "no fares returned";
    } catch (err) {
      lastError = String(err && err.message ? err.message : err);
    }
  }
  return json(502, { error: lastError, fares: [] });
}
