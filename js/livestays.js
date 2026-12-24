/* ==========================================================================
   Life$ave — live stays
   Searches /api/hotels (Amadeus / Hotellook when keys are configured on
   the server, otherwise dated Booking.com live-search links). Booking and
   payment always happen on the provider's site.
   ========================================================================== */
(function () {
  'use strict';

  const grid = document.getElementById('liveStaysGrid');
  if (!grid) return;

  const UTIL = window.LIFESAVE_AIRPORT_UTIL;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const money = (v, cur) => {
    const symbols = { USD: '$', EUR: '€', GBP: '£', CAD: 'CA$', AUD: 'A$' };
    const sym = symbols[cur] || (cur ? cur + ' ' : '$');
    return sym + Math.round(Number(v) || 0).toLocaleString('en-US');
  };

  const CITY_CODES = {
    'new york': 'NYC', 'london': 'LON', 'paris': 'PAR', 'tokyo': 'TYO',
    'rome': 'ROM', 'milan': 'MIL', 'barcelona': 'BCN', 'dubai': 'DXB',
    'toronto': 'YYZ', 'cairo': 'CAI', 'lisbon': 'LIS', 'bangkok': 'BKK',
    'sydney': 'SYD', 'los angeles': 'LAX', 'chicago': 'CHI',
    'san francisco': 'SFO', 'hurghada': 'HRG', 'abu dhabi': 'AUH',
    'sharm el-sheikh': 'SSH', 'vancouver': 'YVR', 'montreal': 'YUL',
    'las vegas': 'LAS', 'miami': 'MIA', 'bali': 'DPS', 'denpasar-bali island': 'DPS'
  };

  function isoPlus(days) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function prettyDate(iso) {
    const d = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function parseCityInput(text) {
    const raw = String(text || '').trim();
    const city = raw.split(' (')[0].split(',')[0].trim();
    const found = UTIL ? UTIL.find(raw) : null;
    const key = city.toLowerCase();
    const cityCode = found ? found.iata : (CITY_CODES[key] || '');
    return { city: found ? found.city : city, raw, cityCode };
  }

  function providerLinks(city, checkin, checkout, guests) {
    const enc = encodeURIComponent;
    return [
      {
        name: 'Booking.com',
        desc: 'Live availability for your exact dates — book and pay on Booking.com.',
        url: `https://www.booking.com/searchresults.html?ss=${enc(city)}&checkin=${checkin}&checkout=${checkout}&group_adults=${guests}&no_rooms=1`
      },
      {
        name: 'Agoda',
        desc: 'Asia-Pacific focused live hotel prices for your dates.',
        url: `https://www.agoda.com/en-us/search?city=${enc(city)}&checkIn=${checkin}&checkOut=${checkout}&adults=${guests}`
      },
      {
        name: 'Expedia',
        desc: 'Bundle flight + hotel and save — pay securely on Expedia.',
        url: `https://www.expedia.com/Hotel-Search?destination=${enc(city)}&startDate=${checkin}&endDate=${checkout}&adults=${guests}&rooms=1`
      },
      {
        name: 'Hotels.com',
        desc: 'Collect reward nights on live hotel offers.',
        url: `https://www.hotels.com/Hotel-Search?destination=${enc(city)}&startDate=${checkin}&endDate=${checkout}&adults=${guests}&rooms=1`
      }
    ];
  }

  function renderProviderFallback(city, checkin, checkout, guests) {
    grid.innerHTML = providerLinks(city, checkin, checkout, guests).map((p) => `
      <article class="hotel-card hotel-card--provider">
        <div class="hotel-body">
          <h3>${esc(p.name)}</h3>
          <p>${esc(p.desc)}</p>
          <a class="btn btn--primary btn--sm" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">See live stays &amp; book <svg class="ico" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>
        </div>
      </article>`).join('');
  }

  function renderHotels(data, opts) {
    const hotels = Array.isArray(data.hotels) ? data.hotels : [];
    if (!hotels.length) {
      renderProviderFallback(opts.city, opts.checkin, opts.checkout, opts.guests);
      return;
    }
    grid.innerHTML = hotels.map((h) => {
      const stars = Number(h.stars) || 0;
      const priceLine = h.priceType === 'night'
        ? `${money(h.price, h.currency)}<span> /night</span>`
        : `${money(h.price, h.currency)}<span> for your stay</span>`;
      const bookUrl = h.bookUrl || `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${h.name}, ${opts.city}`)}&checkin=${opts.checkin}&checkout=${opts.checkout}&group_adults=${opts.guests}&no_rooms=1`;
      const photo = h.photo
        ? `<img src="${esc(h.photo)}" alt="${esc(h.name)}" loading="lazy" onerror="this.remove()">`
        : `<div class="hotel-photo-fallback" aria-hidden="true">${esc(String(h.name || '?')[0])}</div>`;
      return `
        <article class="hotel-card">
          <div class="hotel-media">${photo}
            ${stars ? `<span class="hotel-stars" aria-label="${stars} star">${'★'.repeat(Math.min(5, stars))}</span>` : ''}
          </div>
          <div class="hotel-body">
            <h3>${esc(h.name)}</h3>
            ${h.area ? `<p class="hotel-area">${esc(h.area)}</p>` : ''}
            <p class="hotel-price">${priceLine}</p>
            ${h.totalPrice && h.priceType === 'night' ? `<p class="hotel-total">${money(h.totalPrice, h.currency)} total for your dates</p>` : ''}
            <a class="btn btn--primary btn--sm" href="${esc(bookUrl)}" target="_blank" rel="noopener noreferrer">Book now <svg class="ico" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>
          </div>
        </article>`;
    }).join('');
  }

  async function searchStays(opts) {
    const status = document.getElementById('liveStaysStatus');
    grid.innerHTML = `<article class="hotel-card hotel-card--provider"><div class="hotel-body"><p class="fare-loading">Checking live stays in ${esc(opts.city)}…</p></div></article>`;
    if (status) status.textContent = 'Checking live stays…';

    const qs = new URLSearchParams({
      city: opts.city, cityCode: opts.cityCode || '',
      checkin: opts.checkin, checkout: opts.checkout,
      guests: String(opts.guests || 2), currency: 'USD'
    });

    let data = null;
    for (let attempt = 0; attempt < 2 && !data; attempt += 1) {
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 45000);
        const res = await fetch(`/api/hotels?${qs.toString()}`, { signal: controller.signal });
        window.clearTimeout(timer);
        if (!res.ok) throw new Error('feed ' + res.status);
        data = await res.json();
      } catch (e) {
        if (attempt === 0) await new Promise((r) => window.setTimeout(r, 1500));
      }
    }

    if (!data) {
      renderProviderFallback(opts.city, opts.checkin, opts.checkout, opts.guests);
      if (status) status.textContent = 'Live feed busy — dated provider links below';
      return;
    }

    renderHotels(data, opts);
    if (status) {
      status.textContent = data.fallback
        ? `Live search links · ${esc(prettyDate(opts.checkin))} – ${esc(prettyDate(opts.checkout))}`
        : `${data.source} · checked ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    }
  }

  function init() {
    const cityInput = document.getElementById('lsCity');
    const checkinInput = document.getElementById('lsCheckin');
    const checkoutInput = document.getElementById('lsCheckout');
    const guestsInput = document.getElementById('lsGuests');
    const form = document.getElementById('liveStaysForm');
    if (!form || !cityInput) return;

    const todayPlus = isoPlus(21);
    if (checkinInput && !checkinInput.value) checkinInput.value = todayPlus;
    if (checkoutInput && !checkoutInput.value) checkoutInput.value = isoPlus(26);
    if (checkinInput) checkinInput.min = isoPlus(0);

    const run = () => {
      const parsed = parseCityInput(cityInput.value || 'Toronto');
      const checkin = checkinInput ? checkinInput.value : todayPlus;
      let checkout = checkoutInput ? checkoutInput.value : isoPlus(26);
      if (checkout <= checkin) {
        const d = new Date(`${checkin}T12:00:00`);
        d.setDate(d.getDate() + 5);
        checkout = d.toISOString().slice(0, 10);
        if (checkoutInput) checkoutInput.value = checkout;
      }
      searchStays({
        city: parsed.city,
        cityCode: parsed.cityCode,
        checkin, checkout,
        guests: guestsInput ? Number(guestsInput.value) || 2 : 2
      });
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      run();
    });

    /* Hero stays search for a city we have no collected ranges for already
       opens Booking.com directly — this section is the on-site version. */
    run();
  }

  init();
  window.LifeSaveLiveStays = { searchStays };
})();
