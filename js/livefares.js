/* ==========================================================================
   Life$ave — live fare feed (on-site prices)
   Fetches real offers from our own server's /api/fares (see server.py),
   which queries Google Flights live. Booking buttons hand off to
   Expedia / Google Flights / the airline, where the traveler pays —
   Life$ave never handles payment. If the feed server isn't running
   (pure static hosting), cards fall back to dated provider links.
   ========================================================================== */
(function () {
  'use strict';

  const UTIL = window.LIFESAVE_AIRPORT_UTIL;
  const money = (v) => '$' + Math.round(Number(v) || 0).toLocaleString('en-US');
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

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

  const cache = new Map();

  async function fetchFares(opts) {
    const key = [opts.from, opts.to, opts.depart, opts.return, opts.tripType, opts.cabin, opts.travelers].join('|');
    if (cache.has(key)) return cache.get(key);
    const qs = new URLSearchParams({
      from: opts.from, to: opts.to, depart: opts.depart,
      return: opts.return || '', trip: opts.tripType === 'oneway' ? 'oneway' : 'roundtrip',
      cabin: opts.cabin || 'economy', adults: String(opts.travelers || 1)
    });
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 45000);
    try {
      let res = await fetch(`/api/fares?${qs.toString()}`, { signal: controller.signal });
      if (!res.ok) {
        await new Promise((r) => window.setTimeout(r, 1800));
        res = await fetch(`/api/fares?${qs.toString()}`, { signal: controller.signal });
      }
      if (!res.ok) throw new Error('feed ' + res.status);
      const data = await res.json();
      const fares = Array.isArray(data.fares) ? data.fares : [];
      cache.set(key, fares);
      return fares;
    } finally {
      window.clearTimeout(timer);
    }
  }

  function legsSummary(fare) {
    if (!fare.legs || !fare.legs.length) return '';
    const codes = [fare.legs[0].from, ...fare.legs.map((l) => l.to)];
    return codes.join(' → ');
  }

  function stopsText(fare) {
    const n = (fare.legs || []).length;
    if (!n) return '';
    const connections = Math.max(0, n - 1);
    if (connections === 0) return 'Nonstop';
    return `${connections} stop${connections > 1 ? 's' : ''}`;
  }

  function durationText(fare, tripType) {
    const mins = fare.durationMin || 0;
    if (!mins) return '';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const base = `${h}h ${String(m).padStart(2, '0')}m`;
    return tripType === 'roundtrip' ? `${base} outbound` : `${base} total`;
  }

  function bookButtons(fromA, toA, opts, airlineName, bookUrl) {
    const W = window.LifeSaveWorld;
    const expedia = bookUrl || (W && W.expediaDatedUrl
      ? W.expediaDatedUrl(fromA, toA, opts)
      : `https://www.expedia.com/Flights-Search?flightType=${opts.tripType}`);
    const google = W && W.googleDatedUrl
      ? W.googleDatedUrl(fromA, toA, opts, airlineName || undefined)
      : 'https://www.google.com/travel/flights';
    return `
      <div class="fare-actions">
        <a class="btn btn--primary btn--sm" href="${esc(expedia)}" target="_blank" rel="noopener noreferrer">${bookUrl ? 'Book now' : 'Book on Expedia'} <svg class="ico" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>
        <a class="btn btn--outline btn--sm" href="${esc(google)}" target="_blank" rel="noopener noreferrer">Live on Google</a>
      </div>`;
  }

  /* ---------- Planner integration ---------- */
  async function mountPlanner(plan) {
    const host = document.getElementById('plannerLiveFares');
    if (!host || !UTIL) return;
    const fromA = UTIL.byIata.get(plan.from.iata);
    const toA = UTIL.byIata.get(plan.to.iata);
    if (!fromA || !toA) return;
    const opts = {
      from: fromA.iata, to: toA.iata,
      depart: plan.depart || isoPlus(21),
      return: plan.tripType === 'roundtrip' ? (plan.return || isoPlus(28)) : '',
      tripType: plan.tripType || 'roundtrip',
      cabin: plan.cabin || 'economy',
      travelers: plan.travelers || 1
    };
    host.hidden = false;
    host.innerHTML = `
      <h3><span class="live-dot" aria-hidden="true"></span> Live fares for your dates</h3>
      <p class="direct-sub">${esc(fromA.city)} (${esc(fromA.iata)}) → ${esc(toA.city)} (${esc(toA.iata)}) · ${esc(prettyDate(opts.depart))}${opts.return ? ` → ${esc(prettyDate(opts.return))}` : ' · one-way'} · fetched just now from Google Flights…</p>`;
    try {
      const fares = await fetchFares(opts);
      if (!fares.length) throw new Error('empty');
      const rows = fares.slice(0, 4).map((fare) => `
        <div class="livefare-row">
          <div class="livefare-main">
            <strong>${money(fare.price)}</strong>
            <span>${esc(fare.airlines.join(' + '))} · ${esc(stopsText(fare))} · ${esc(durationText(fare, opts.tripType))}</span>
            <small>${esc(legsSummary(fare))}</small>
          </div>
          ${bookButtons(fromA, toA, opts, fare.airlines[0], fare.bookUrl)}
        </div>`).join('');
      host.innerHTML = `
        <h3><span class="live-dot" aria-hidden="true"></span> Live fares for your dates</h3>
        <p class="direct-sub">Real offers pulled live for ${esc(prettyDate(opts.depart))}${opts.return ? ` – ${esc(prettyDate(opts.return))}` : ''} · ${opts.travelers} traveler(s). Tap Book — you pay securely on Expedia or the airline.</p>
        <div class="livefare-list">${rows}</div>`;
    } catch (e) {
      host.innerHTML = `
        <h3>Live fares</h3>
        <p class="direct-sub">The live feed is busy right now — your dated provider links above still open real bookable offers for these exact dates.</p>
        ${bookButtons(fromA, toA, opts)}`;
    }
  }

  /* ---------- Featured routes ---------- */
  const FEATURED = [
    { from: 'YYZ', to: 'DXB', note: 'Toronto → Dubai' },
    { from: 'YYZ', to: 'CAI', note: 'Toronto → Cairo, Egypt' },
    { from: 'YYZ', to: 'HRG', note: 'Toronto → Hurghada, Egypt' },
    { from: 'YYZ', to: 'AUH', note: 'Toronto → Abu Dhabi' },
    { from: 'YYZ', to: 'SSH', note: 'Toronto → Sharm El Sheikh' },
    { from: 'YUL', to: 'DXB', note: 'Montreal → Dubai' },
    { from: 'YVR', to: 'DXB', note: 'Vancouver → Dubai' },
    { from: 'YYC', to: 'DXB', note: 'Calgary → Dubai' },
    { from: 'JFK', to: 'DXB', note: 'New York → Dubai' },
    { from: 'LHR', to: 'DXB', note: 'London → Dubai' }
  ];

  async function renderFeatured() {
    const grid = document.getElementById('featuredGrid');
    if (!grid || !UTIL) return;
    const depart = isoPlus(30);
    const ret = isoPlus(37);

    grid.innerHTML = FEATURED.map((r, i) => {
      const fromA = UTIL.byIata.get(r.from);
      const toA = UTIL.byIata.get(r.to);
      const label = fromA && toA ? `${fromA.city} (${r.from}) → ${toA.city} (${r.to})` : r.note;
      return `
        <article class="fare-card" data-featured="${i}">
          <p class="fare-route">${esc(label)}</p>
          <p class="fare-sub">${esc(fromA ? fromA.country : '')} → ${esc(toA ? toA.country : '')} · ${esc(prettyDate(depart))} – ${esc(prettyDate(ret))} · round trip</p>
          <div class="fare-price-line"><span class="fare-loading">Checking live fares…</span></div>
          <div class="fare-result"></div>
        </article>`;
    }).join('');

    let next = 0;
    async function worker() {
      while (next < FEATURED.length) {
        const i = next;
        next += 1;
        const route = FEATURED[i];
        const card = grid.querySelector(`[data-featured="${i}"]`);
        if (!card) continue;
        const fromA = UTIL.byIata.get(route.from);
        const toA = UTIL.byIata.get(route.to);
        const opts = {
          from: route.from, to: route.to, depart, return: ret,
          tripType: 'roundtrip', cabin: 'economy', travelers: 1
        };
        const priceLine = card.querySelector('.fare-price-line');
        const result = card.querySelector('.fare-result');
        try {
          const fares = await fetchFares(opts);
          if (!fares.length) throw new Error('empty');
          const best = fares[0];
          priceLine.innerHTML = `<strong class="fare-price">${money(best.price)}</strong><span class="fare-from">live round trip · ${esc(best.airlines.join(' + '))}</span>`;
          result.innerHTML = `
            <p class="fare-meta">${esc(stopsText(best))} · ${esc(durationText(best, 'roundtrip'))} · ${esc(legsSummary(best))}</p>
            ${bookButtons(fromA, toA, opts, best.airlines[0], best.bookUrl)}`;
        } catch (e) {
          priceLine.innerHTML = `<span class="fare-from">Live feed busy — check today's price:</span>`;
          result.innerHTML = bookButtons(fromA, toA, opts);
        }
      }
    }

    await Promise.all([worker(), worker(), worker()]);
    const updated = document.getElementById('featuredUpdated');
    if (updated) {
      updated.textContent = `Live · checked ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    }
  }

  renderFeatured();

  window.LifeSaveLiveFares = { fetchFares, mountPlanner, FEATURED };
})();
