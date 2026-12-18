/* ==========================================================================
   Life$ave — live destination intel
   Weather + local time from Open-Meteo (no key required) and currency
   rates from ExchangeRate-API. Everything degrades gracefully offline:
   cards show the city and local time, and the converter explains itself.
   ========================================================================== */
(function () {
  'use strict';

  const grid = document.getElementById('liveGrid');
  if (!grid) return;

  const CITIES = [
    { name: 'Lisbon', country: 'Portugal', lat: 38.7223, lon: -9.1393, tz: 'Europe/Lisbon', currency: 'EUR', symbol: '€' },
    { name: 'Paris', country: 'France', lat: 48.8566, lon: 2.3522, tz: 'Europe/Paris', currency: 'EUR', symbol: '€' },
    { name: 'London', country: 'United Kingdom', lat: 51.5074, lon: -0.1278, tz: 'Europe/London', currency: 'GBP', symbol: '£' },
    { name: 'Tokyo', country: 'Japan', lat: 35.6762, lon: 139.6503, tz: 'Asia/Tokyo', currency: 'JPY', symbol: '¥' },
    { name: 'Bali', country: 'Indonesia', lat: -8.4095, lon: 115.1889, tz: 'Asia/Makassar', currency: 'IDR', symbol: 'Rp' },
    { name: 'New York', country: 'United States', lat: 40.7128, lon: -74.006, tz: 'America/New_York', currency: 'USD', symbol: '$' },
    { name: 'Cancún', country: 'Mexico', lat: 21.1619, lon: -86.8515, tz: 'America/Cancun', currency: 'MXN', symbol: 'MX$' },
    { name: 'Sydney', country: 'Australia', lat: -33.8688, lon: 151.2093, tz: 'Australia/Sydney', currency: 'AUD', symbol: 'A$' }
  ];

  const CONDITIONS = {
    0: 'Clear sky', 1: 'Mainly clear', 2: 'Partly cloudy', 3: 'Overcast',
    45: 'Foggy', 48: 'Foggy', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Drizzle',
    56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain',
    65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow',
    73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Light showers',
    81: 'Rain showers', 82: 'Violent showers', 85: 'Snow showers', 86: 'Snow showers',
    95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with hail'
  };

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const timeFmt = (tz) => new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz
  });
  const dayFmt = (tz) => new Intl.DateTimeFormat('en-GB', {
    weekday: 'short', timeZone: tz
  });

  let weatherByIndex = new Array(CITIES.length).fill(null);
  let rates = null;
  let rateUpdated = '';

  function renderCards() {
    const now = new Date();
    grid.innerHTML = CITIES.map((city, i) => {
      const w = weatherByIndex[i];
      const fx = '';
      const temp = w && w.temperature_2m != null ? `${Math.round(w.temperature_2m)}°C` : '—';
      const cond = w && CONDITIONS[w.weather_code] ? CONDITIONS[w.weather_code] : 'Live feed loading…';
      const wind = w && w.wind_speed_10m != null ? `${Math.round(w.wind_speed_10m)} km/h wind` : '';
      return `
        <article class="live-card">
          <div class="live-top">
            <div>
              <h3 class="live-city">${esc(city.name)}</h3>
              <span class="live-country">${esc(city.country)}</span>
            </div>
            <span class="live-dot" aria-hidden="true"></span>
          </div>
          <div class="live-time" data-tz="${esc(city.tz)}">${esc(dayFmt(city.tz).format(now))} · ${esc(timeFmt(city.tz).format(now))} local</div>
          <div class="live-temp">${temp}</div>
          <p class="live-cond">${esc(cond)}${wind ? ` · ${esc(wind)}` : ''}</p>
          <p class="live-fx">$100 ≈ ${esc(city.symbol)}${rates && rates[city.currency] ? Math.round(100 * rates[city.currency]).toLocaleString('en-US') : '—'}${fx ? fx.replace('per $1', ' per $1') : ''}</p>
        </article>`;
    }).join('');
  }

  function tickClocks() {
    const now = new Date();
    grid.querySelectorAll('[data-tz]').forEach((el) => {
      const tz = el.getAttribute('data-tz');
      try {
        el.textContent = `${dayFmt(tz).format(now)} · ${timeFmt(tz).format(now)} local`;
      } catch (e) { /* keep last rendered time */ }
    });
  }

  async function loadWeather() {
    const lats = CITIES.map((c) => c.lat).join(',');
    const lons = CITIES.map((c) => c.lon).join(',');
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('weather ' + res.status);
    const json = await res.json();
    const list = Array.isArray(json) ? json : [json];
    weatherByIndex = list.map((loc) => (loc && loc.current) || null);
  }

  async function loadRates() {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('fx ' + res.status);
    const json = await res.json();
    if (json.result !== 'success' || !json.rates) throw new Error('fx payload');
    rates = json.rates;
    rateUpdated = json.time_last_update_utc || '';
  }

  function convert() {
    const amountEl = document.getElementById('fxAmount');
    const targetEl = document.getElementById('fxTarget');
    const outEl = document.getElementById('fxResult');
    const rateEl = document.getElementById('converterRate');
    if (!amountEl || !targetEl || !outEl) return;
    const amount = Number(amountEl.value);
    const code = targetEl.value;
    if (!rates || !rates[code]) {
      outEl.textContent = '—';
      if (rateEl) rateEl.textContent = 'Live rates unavailable right now — check your connection and try again.';
      return;
    }
    const safe = Number.isFinite(amount) && amount >= 0 ? amount : 0;
    const converted = safe * rates[code];
    outEl.textContent = converted.toLocaleString('en-US', {
      maximumFractionDigits: converted >= 10000 ? 0 : 2
    }) + ' ' + code;
    if (rateEl) {
      rateEl.textContent = `1 USD = ${rates[code].toLocaleString('en-US', { maximumFractionDigits: 4 })} ${code}` +
        (rateUpdated ? ` · rates updated ${rateUpdated}` : '');
    }
  }

  async function refreshAll() {
    const updatedEl = document.getElementById('liveUpdated');
    const [w, r] = await Promise.allSettled([loadWeather(), loadRates()]);
    renderCards();
    convert();
    if (updatedEl) {
      const stamp = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
      updatedEl.textContent = (w.status === 'fulfilled' || r.status === 'fulfilled')
        ? `Live · checked ${stamp}`
        : 'Live feeds unreachable — showing local times only';
    }
  }

  renderCards();
  refreshAll();
  window.setInterval(tickClocks, 20000);
  window.setInterval(refreshAll, 10 * 60 * 1000);

  const amountEl = document.getElementById('fxAmount');
  const targetEl = document.getElementById('fxTarget');
  amountEl && amountEl.addEventListener('input', () => { convert(); renderCards(); });
  targetEl && targetEl.addEventListener('change', convert);

  window.LifeSaveLive = { refresh: refreshAll, getRates: () => rates };
})();
