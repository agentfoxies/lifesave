#!/usr/bin/env python3
"""Life$ave server: static site + live fare feed.

Serves the website and GET /api/fares which fetches live flight offers
from Google Flights (via fast-flights query building) using curl with a
browser User-Agent, then parses the ds:1 payload. Results are cached
in-memory for 10 minutes per unique search.

Run:  pip install -r requirements.txt && python3 server.py
Port: PORT env var (default 3000).
"""
import json
import os
import re
import subprocess
import threading
import time
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36")

try:
    from fast_flights import FlightQuery, Passengers, create_query
    from fast_flights.parser import parse_js
    HAVE_FF = True
except Exception:  # pragma: no cover
    HAVE_FF = False

CACHE = {}
CACHE_LOCK = threading.Lock()
CACHE_TTL = 600  # seconds


def _time_str(t):
    try:
        return f"{int(t[0] or 0):02d}:{int(t[1] or 0):02d}"
    except Exception:
        return ""


def _date_str(d):
    try:
        y, m, day = (int(x) for x in d)
        return f"{y:04d}-{m:02d}-{day:02d}"
    except Exception:
        return ""


def fetch_fares(frm, to, depart, ret, trip, cabin, adults):
    if not HAVE_FF:
        raise RuntimeError("fast-flights is not installed on the server")
    seat = {"economy": "economy", "premium": "premium-economy",
            "business": "business", "first": "first"}.get(cabin, "economy")
    trip_type = "round-trip" if trip == "roundtrip" else "one-way"
    flights = [FlightQuery(date=depart, from_airport=frm, to_airport=to)]
    if trip_type == "round-trip" and ret:
        flights.append(FlightQuery(date=ret, from_airport=to, to_airport=frm))
    query = create_query(
        flights=flights, trip=trip_type, seat=seat,
        passengers=Passengers(adults=adults), currency="USD",
    )
    url = "https://www.google.com/travel/flights?" + urllib.parse.urlencode(query.params())
    proc = subprocess.run(
        ["curl", "-s", "-m", "40", "-A", UA,
         "-H", "Accept-Language: en-US,en;q=0.9", url],
        capture_output=True, timeout=50,
    )
    html = proc.stdout.decode("utf-8", "ignore")
    if not html:
        raise RuntimeError("empty response from fare source")
    scripts = re.findall(r"<script[^>]*>(.*?)</script>", html, re.S)
    main = [s for s in scripts if "key: 'ds:1'" in s]
    if not main:
        raise RuntimeError("fare payload not found (source may be busy)")
    result = parse_js(main[0])
    fares = []
    for f in result[:6]:
        legs = []
        for leg in f.flights:
            legs.append({
                "from": leg.from_airport.code, "to": leg.to_airport.code,
                "departDate": _date_str(leg.departure.date),
                "departTime": _time_str(leg.departure.time),
                "arriveDate": _date_str(leg.arrival.date),
                "arriveTime": _time_str(leg.arrival.time),
                "durationMin": leg.duration,
            })
        fares.append({
            "price": f.price, "currency": "USD",
            "airlines": list(f.airlines), "legs": legs,
            "durationMin": sum(l["durationMin"] or 0 for l in legs),
        })
    fares.sort(key=lambda x: x["price"])
    return fares


def _curl_json(url, data=None):
    cmd = ["curl", "-s", "-m", "40", "-A", UA]
    if data:
        cmd += ["-X", "POST", "-H", "Content-Type: application/x-www-form-urlencoded", "--data", data]
    cmd.append(url)
    proc = subprocess.run(cmd, capture_output=True, timeout=50)
    return json.loads(proc.stdout.decode("utf-8", "ignore") or "{}")


_amadeus_token = {"token": None, "at": 0.0}


def _amadeus_token():
    if _amadeus_token["token"] and time.time() - _amadeus_token["at"] < 1500:
        return _amadeus_token["token"]
    base = "https://api.amadeus.com" if os.environ.get("AMADEUS_ENV") == "prod" else "https://test.api.amadeus.com"
    data = urllib.parse.urlencode({
        "grant_type": "client_credentials",
        "client_id": os.environ.get("AMADEUS_CLIENT_ID", ""),
        "client_secret": os.environ.get("AMADEUS_CLIENT_SECRET", ""),
    })
    payload = _curl_json(f"{base}/v1/security/oauth2/token", data=data)
    _amadeus_token["token"] = payload.get("access_token")
    _amadeus_token["at"] = time.time()
    return _amadeus_token["token"]


def fetch_hotels_amadeus(city_code, checkin, checkout, guests):
    base = "https://api.amadeus.com" if os.environ.get("AMADEUS_ENV") == "prod" else "https://test.api.amadeus.com"
    token = _amadeus_token()
    if not token:
        raise RuntimeError("amadeus auth failed")
    qs = urllib.parse.urlencode({
        "cityCode": city_code, "checkInDate": checkin, "checkOutDate": checkout,
        "roomQuantity": "1", "adults": str(guests), "radius": "30",
        "radiusUnit": "KM", "max": "12",
    })
    proc = subprocess.run(
        ["curl", "-s", "-m", "40", "-H", f"Authorization: Bearer {token}", f"{base}/v2/shopping/hotel-offers?{qs}"],
        capture_output=True, timeout=50,
    )
    payload = json.loads(proc.stdout.decode("utf-8", "ignore") or "{}")
    nights = max(1, round((__import__("datetime").date.fromisoformat(checkout) - __import__("datetime").date.fromisoformat(checkin)).days))
    hotels = []
    for row in payload.get("data") or []:
        hotel = row.get("hotel") or {}
        prices = [o.get("price") or {} for o in (row.get("offers") or [])]
        prices = [pr for pr in prices if float(pr.get("total") or 0) > 0]
        if not prices:
            continue
        cheapest = min(prices, key=lambda pr: float(pr["total"]))
        total = float(cheapest["total"])
        hotels.append({
            "name": hotel.get("name") or "Hotel",
            "stars": int(hotel.get("rating") or 0),
            "price": round(total / nights),
            "priceType": "night",
            "totalPrice": round(total),
            "currency": cheapest.get("currency") or "USD",
            "photo": ((hotel.get("media") or [{}])[0] or {}).get("uri"),
            "area": ", ".join((hotel.get("address") or {}).get("lines") or []),
        })
    hotels.sort(key=lambda h: h["price"])
    return hotels[:12]


def fetch_hotels_hotellook(city, checkin, checkout):
    token = os.environ.get("HOTELLOOK_TOKEN", "")
    lookup_url = "https://api.hotellook.com/api/v2/json/lookup.json?" + urllib.parse.urlencode(
        {"query": city, "lang": "en", "lookIntoCity": "true", "token": token})
    lookup = _curl_json(lookup_url)
    entry = next((x for x in (lookup if isinstance(lookup, list) else []) if x.get("locationId") or x.get("id")), None)
    location_id = entry and (entry.get("locationId") or entry.get("id"))
    if not location_id:
        raise RuntimeError("hotellook city not found")
    qs = urllib.parse.urlencode({
        "locationId": str(location_id), "checkIn": checkin, "checkOut": checkout,
        "currency": "usd", "language": "en", "limit": "12", "token": token,
    })
    rows = _curl_json(f"https://api.hotellook.com/api/v2/json/cache.json?{qs}")
    hotels = []
    for h in rows if isinstance(rows, list) else []:
        price = round(float(h.get("priceFrom") or 0))
        if price <= 0:
            continue
        hotels.append({
            "name": h.get("hotelName") or "Hotel",
            "stars": int(h.get("stars") or 0),
            "price": price, "priceType": "stay", "totalPrice": price,
            "currency": (h.get("currency") or "USD").upper(),
            "photo": ("https:" + h["photo"]) if h.get("photo") else None,
            "area": h.get("address"),
            "bookUrl": h.get("link"),
        })
    hotels.sort(key=lambda x: x["price"])
    return hotels[:12]


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, fmt, *args):  # keep console quiet-ish
        if "/api/fares" in (fmt % args if args else ""):
            super().log_message(fmt, *args)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/fares":
            self.handle_fares(parsed)
            return
        if parsed.path == "/api/hotels":
            self.handle_hotels(parsed)
            return
        super().do_GET()

    def handle_hotels(self, parsed):
        params = urllib.parse.parse_qs(parsed.query)

        def one(name, default=""):
            vals = params.get(name)
            return vals[0] if vals else default

        city = one("city").strip()
        city_code = one("cityCode").upper()
        checkin = one("checkin")
        checkout = one("checkout")
        currency = one("currency", "USD").upper()
        try:
            guests = max(1, min(16, int(one("guests", "2"))))
        except ValueError:
            guests = 2

        def send(obj, status=200):
            body = json.dumps(obj).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "public, max-age=60")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        if not city or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", checkin) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", checkout):
            send({"error": "invalid params", "hotels": [], "fallback": True}, 400)
            return

        key = ("hotels", city, city_code, checkin, checkout, guests, currency)
        now = time.time()
        with CACHE_LOCK:
            hit = CACHE.get(key)
            if hit and now - hit[0] < CACHE_TTL:
                send(hit[1])
                return

        attempts = []
        if os.environ.get("AMADEUS_CLIENT_ID") and os.environ.get("AMADEUS_CLIENT_SECRET"):
            attempts.append((lambda: fetch_hotels_amadeus(city_code, checkin, checkout, guests), "Amadeus (live hotel inventory)"))
        if os.environ.get("HOTELLOOK_TOKEN"):
            attempts.append((lambda: fetch_hotels_hotellook(city, checkin, checkout), "Hotellook (live hotel prices)"))

        for fn, source in attempts:
            try:
                hotels = fn()
                if hotels:
                    payload = {
                        "city": city, "checkin": checkin, "checkout": checkout,
                        "guests": guests, "currency": currency,
                        "fetchedAt": int(now), "source": source,
                        "hotels": hotels, "fallback": False,
                    }
                    with CACHE_LOCK:
                        CACHE[key] = (now, payload)
                    send(payload)
                    return
            except Exception:
                continue

        send({
            "city": city, "checkin": checkin, "checkout": checkout,
            "guests": guests, "currency": currency, "fetchedAt": int(now),
            "source": "Booking.com live search (dated links)",
            "hotels": [], "fallback": True,
        })

    def handle_fares(self, parsed):
        params = urllib.parse.parse_qs(parsed.query)

        def one(name, default=""):
            vals = params.get(name)
            return vals[0] if vals else default

        frm = one("from").upper()
        to = one("to").upper()
        depart = one("depart")
        ret = one("return")
        trip = one("trip", "roundtrip")
        cabin = one("cabin", "economy")
        try:
            adults = max(1, min(9, int(one("adults", "1"))))
        except ValueError:
            adults = 1

        def send(obj, status=200):
            body = json.dumps(obj).encode()
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "public, max-age=60")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        if not (re.fullmatch(r"[A-Z]{3}", frm) and re.fullmatch(r"[A-Z]{3}", to)) \
                or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", depart):
            send({"error": "invalid params", "fares": []}, 400)
            return

        key = (frm, to, depart, ret, trip, cabin, adults)
        now = time.time()
        with CACHE_LOCK:
            hit = CACHE.get(key)
            if hit and now - hit[0] < CACHE_TTL:
                send(hit[1])
                return

        try:
            fares = fetch_fares(frm, to, depart, ret, trip, cabin, adults)
            payload = {
                "from": frm, "to": to, "depart": depart, "return": ret,
                "trip": trip, "cabin": cabin, "adults": adults,
                "currency": "USD", "fetchedAt": int(now),
                "source": "Google Flights (live feed)",
                "fares": fares,
            }
            with CACHE_LOCK:
                CACHE[key] = (now, payload)
            send(payload)
        except Exception as exc:  # noqa: BLE001 - surface a clean JSON error
            send({"error": str(exc), "fares": []}, 502)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "3000"))
    server = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    print(f"Life$ave on http://localhost:{port} (live feed: {'on' if HAVE_FF else 'OFF - pip install -r requirements.txt'})")
    server.serve_forever()
