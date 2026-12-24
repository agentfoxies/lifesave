/* ==========================================================================
   Life$ave — live hotel/stay offers (Netlify Function)
   GET /api/hotels?city=Toronto&cityCode=YYZ&checkin=2027-01-07
       &checkout=2027-01-12&guests=2&currency=USD

   Provider chain (first with results wins):
   1. Amadeus Hotel Offers — env AMADEUS_CLIENT_ID / AMADEUS_CLIENT_SECRET
      (same free keys as flights: developers.amadeus.com)
   2. Hotellook            — env HOTELLOOK_TOKEN
      (free affiliate token: hotellook.com partner program)
      Returns real hotel prices + booking deeplinks.
   3. Fallback (no key)    — empty list + source flag; the frontend then
      renders dated live-search links to Booking.com / Agoda / Expedia /
      Hotels.com, which are real bookable offers one tap away.

   Payment always happens on the provider's site.
   ========================================================================== */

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

function nightsBetween(checkin, checkout) {
  const a = new Date(`${checkin}T12:00:00`);
  const b = new Date(`${checkout}T12:00:00`);
  const n = Math.round((b - a) / 86400000);
  return Number.isFinite(n) && n > 0 ? n : 1;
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
  const data = await res.json();
  amadeusToken = data.access_token;
  amadeusTokenAt = Date.now();
  return amadeusToken;
}

async function hotelsFromAmadeus({ cityCode, checkin, checkout, guests }) {
  if (!process.env.AMADEUS_CLIENT_ID || !process.env.AMADEUS_CLIENT_SECRET) throw new Error("no amadeus keys");
  if (!/^[A-Z]{3,4}$/.test(cityCode || "")) throw new Error("cityCode required");
  const base = process.env.AMADEUS_ENV === "prod" ? "https://api.amadeus.com" : "https://test.api.amadeus.com";
  const token = await getAmadeusToken();
  const params = new URLSearchParams({
    cityCode,
    checkInDate: checkin,
    checkOutDate: checkout,
    roomQuantity: "1",
    adults: String(guests || 2),
    radius: "30",
    radiusUnit: "KM",
    max: "12",
  });
  const res = await fetch(`${base}/v2/shopping/hotel-offers?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`amadeus hotels ${res.status}`);
  const payload = await res.json();
  const nights = nightsBetween(checkin, checkout);
  const rows = Array.isArray(payload.data) ? payload.data : [];
  return rows
    .map((row) => {
      const hotel = row.hotel || {};
      const offers = Array.isArray(row.offers) ? row.offers : [];
      const cheapest = offers
        .map((o) => o.price || {})
        .filter((p) => Number(p.total) > 0)
        .sort((a, b) => Number(a.total) - Number(b.total))[0];
      if (!cheapest) return null;
      const total = Number(cheapest.total);
      return {
        name: hotel.name || "Hotel",
        stars: Number(hotel.rating) || 0,
        price: Math.round(total / nights),
        priceType: "night",
        totalPrice: Math.round(total),
        currency: cheapest.currency || "USD",
        photo: hotel.media && hotel.media[0] ? hotel.media[0].uri : undefined,
        area: ((hotel.address || {}).lines || []).join(", ") || hotel.cityCode || undefined,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.price - b.price)
    .slice(0, 12);
}

async function hotelsFromHotellook({ city, checkin, checkout, guests, currency }) {
  const token = process.env.HOTELLOOK_TOKEN;
  if (!token) throw new Error("no hotellook token");
  const lookupUrl =
    `https://api.hotellook.com/api/v2/json/lookup.json?query=${encodeURIComponent(city)}` +
    `&lang=en&lookIntoCity=true&token=${encodeURIComponent(token)}`;
  const lookupRes = await fetch(lookupUrl);
  if (!lookupRes.ok) throw new Error(`hotellook lookup ${lookupRes.status}`);
  const lookup = await lookupRes.json();
  const entry = Array.isArray(lookup) ? lookup.find((x) => x && (x.locationId || x.id)) : null;
  const locationId = entry && (entry.locationId ?? entry.id);
  if (!locationId) throw new Error("hotellook city not found");

  const params = new URLSearchParams({
    locationId: String(locationId),
    checkIn: checkin,
    checkOut: checkout,
    currency: (currency || "USD").toLowerCase(),
    language: "en",
    limit: "12",
    token,
  });
  const res = await fetch(`https://api.hotellook.com/api/v2/json/cache.json?${params}`);
  if (!res.ok) throw new Error(`hotellook cache ${res.status}`);
  const rows = await res.json();
  return (Array.isArray(rows) ? rows : [])
    .map((h) => ({
      name: h.hotelName || "Hotel",
      stars: Number(h.stars) || 0,
      price: Math.round(Number(h.priceFrom) || 0),
      priceType: "stay",
      totalPrice: Math.round(Number(h.priceFrom) || 0),
      currency: (h.currency || currency || "USD").toUpperCase(),
      photo: h.photo ? `https:${h.photo}` : undefined,
      area: h.address || undefined,
      bookUrl: h.link || undefined,
    }))
    .filter((h) => h.price > 0)
    .sort((a, b) => a.price - b.price)
    .slice(0, 12);
}

export async function handler(event) {
  const qs = event.queryStringParameters || {};
  const city = String(qs.city || "").trim();
  const cityCode = String(qs.cityCode || "").toUpperCase();
  const checkin = String(qs.checkin || "");
  const checkout = String(qs.checkout || "");
  const guests = Math.max(1, Math.min(16, parseInt(qs.guests || "2", 10) || 2));
  const currency = String(qs.currency || "USD").toUpperCase();
  const opts = { city, cityCode, checkin, checkout, guests, currency };

  if (!city || !/^\d{4}-\d{2}-\d{2}$/.test(checkin) || !/^\d{4}-\d{2}-\d{2}$/.test(checkout)) {
    return json(400, { error: "invalid params", hotels: [], fallback: true });
  }

  const key = [city, cityCode, checkin, checkout, guests, currency].join("|");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return json(200, hit.payload);

  const attempts = [];
  if (process.env.AMADEUS_CLIENT_ID && process.env.AMADEUS_CLIENT_SECRET) {
    attempts.push({ fn: hotelsFromAmadeus, source: "Amadeus (live hotel inventory)" });
  }
  if (process.env.HOTELLOOK_TOKEN) {
    attempts.push({ fn: hotelsFromHotellook, source: "Hotellook (live hotel prices)" });
  }

  for (const attempt of attempts) {
    try {
      const hotels = await attempt.fn(opts);
      if (hotels && hotels.length) {
        const payload = {
          city, checkin, checkout, guests, currency,
          fetchedAt: Math.floor(Date.now() / 1000),
          source: attempt.source, hotels, fallback: false,
        };
        cache.set(key, { at: Date.now(), payload });
        return json(200, payload);
      }
    } catch { /* fall through to next provider / fallback */ }
  }

  return json(200, {
    city, checkin, checkout, guests, currency,
    fetchedAt: Math.floor(Date.now() / 1000),
    source: "Booking.com live search (dated links)",
    hotels: [], fallback: true,
  });
}
