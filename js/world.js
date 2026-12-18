/* ==========================================================================
   Life$ave — worldwide flight planner
   Any of ~946 airports in 236 countries (js/airports.js). Distances and
   flight times are computed from real coordinates. Prices are ESTIMATES
   from a distance-based model calibrated on the collected fares in
   data.js — the live, bookable price for your dates is always on the
   airline's own site or the linked search engines. Airline buttons link
   straight to the airline's official website ("Book direct").
   ========================================================================== */
(function () {
  'use strict';

  const UTIL = window.LIFESAVE_AIRPORT_UTIL;
  const AIRPORTS = window.LIFESAVE_AIRPORTS || [];
  if (!UTIL || !AIRPORTS.length) return;

  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
  const money = (v) => '$' + Math.round(v).toLocaleString('en-US');

  /* Major airlines by home country: [name, code, countryCode, domain, alliance] */
  const AIRLINES = [
    ['American Airlines', 'AA', 'US', 'aa.com', 'Oneworld'], ['United Airlines', 'UA', 'US', 'united.com', 'Star Alliance'],
    ['Delta Air Lines', 'DL', 'US', 'delta.com', 'SkyTeam'], ['Southwest Airlines', 'WN', 'US', 'southwest.com', ''],
    ['JetBlue', 'B6', 'US', 'jetblue.com', ''], ['Alaska Airlines', 'AS', 'US', 'alaskaair.com', 'Oneworld'],
    ['Air Canada', 'AC', 'CA', 'aircanada.com', 'Star Alliance'], ['WestJet', 'WS', 'CA', 'westjet.com', ''],
    ['Porter Airlines', 'PD', 'CA', 'flyporter.com', ''], ['Aeromexico', 'AM', 'MX', 'aeromexico.com', 'SkyTeam'],
    ['LATAM Airlines', 'LA', 'BR', 'latamairlines.com', ''], ['Gol Linhas Aéreas', 'G3', 'BR', 'voegol.com.br', ''],
    ['Azul', 'AD', 'BR', 'voeazul.com.br', ''], ['Aerolíneas Argentinas', 'AR', 'AR', 'aerolineas.com.ar', 'SkyTeam'],
    ['Avianca', 'AV', 'CO', 'avianca.com', 'Star Alliance'], ['Copa Airlines', 'CM', 'PA', 'copaair.com', 'Star Alliance'],
    ['British Airways', 'BA', 'UK', 'britishairways.com', 'Oneworld'], ['Virgin Atlantic', 'VS', 'UK', 'virginatlantic.com', 'SkyTeam'],
    ['easyJet', 'U2', 'UK', 'easyjet.com', ''], ['Ryanair', 'FR', 'IE', 'ryanair.com', ''],
    ['Aer Lingus', 'EI', 'IE', 'aerlingus.com', 'Oneworld'], ['Air France', 'AF', 'FR', 'airfrance.com', 'SkyTeam'],
    ['Transavia', 'TO', 'FR', 'transavia.com', ''], ['Lufthansa', 'LH', 'DE', 'lufthansa.com', 'Star Alliance'],
    ['Eurowings', 'EW', 'DE', 'eurowings.com', 'Star Alliance'], ['KLM', 'KL', 'NL', 'klm.com', 'SkyTeam'],
    ['Iberia', 'IB', 'ES', 'iberia.com', 'Oneworld'], ['Vueling', 'VY', 'ES', 'vueling.com', ''],
    ['Air Europa', 'UX', 'ES', 'aireuropa.com', 'SkyTeam'], ['TAP Air Portugal', 'TP', 'PT', 'flytap.com', 'Star Alliance'],
    ['ITA Airways', 'AZ', 'IT', 'ita-airways.com', ''], ['SWISS', 'LX', 'CH', 'swiss.com', 'Star Alliance'],
    ['Austrian Airlines', 'OS', 'AT', 'austrian.com', 'Star Alliance'], ['Brussels Airlines', 'SN', 'BE', 'brusselsairlines.com', 'Star Alliance'],
    ['SAS Scandinavian Airlines', 'SK', 'SE', 'sas.com', 'SkyTeam'], ['Finnair', 'AY', 'FI', 'finnair.com', 'Oneworld'],
    ['Icelandair', 'FI', 'IS', 'icelandair.com', ''], ['Aegean Airlines', 'A3', 'GR', 'aegeanair.com', 'Star Alliance'],
    ['Turkish Airlines', 'TK', 'TR', 'turkishairlines.com', 'Star Alliance'], ['LOT Polish Airlines', 'LO', 'PL', 'lot.com', 'Star Alliance'],
    ['Aeroflot', 'SU', 'RU', 'aeroflot.ru', 'SkyTeam'], ['Ukraine International', 'PS', 'UA', 'flyuia.com', ''],
    ['Emirates', 'EK', 'AE', 'emirates.com', ''], ['Qatar Airways', 'QR', 'QA', 'qatarairways.com', 'Oneworld'],
    ['Etihad Airways', 'EY', 'AE', 'etihad.com', ''], ['Saudia', 'SV', 'SA', 'saudia.com', 'SkyTeam'],
    ['Royal Jordanian', 'RJ', 'JO', 'rj.com', 'Oneworld'], ['Gulf Air', 'GF', 'BH', 'gulfair.com', ''],
    ['Oman Air', 'WY', 'OM', 'omanair.com', ''], ['El Al', 'LY', 'IL', 'elal.com', ''],
    ['Egyptair', 'MS', 'EG', 'egyptair.com', 'Star Alliance'], ['Ethiopian Airlines', 'ET', 'ET', 'ethiopianairlines.com', 'Star Alliance'],
    ['Kenya Airways', 'KQ', 'KE', 'kenya-airways.com', 'SkyTeam'], ['South African Airways', 'SA', 'ZA', 'flysaa.com', ''],
    ['Royal Air Maroc', 'AT', 'MA', 'royalairmaroc.com', 'Oneworld'], ['Air India', 'AI', 'IN', 'airindia.com', 'Star Alliance'],
    ['IndiGo', '6E', 'IN', 'goindigo.in', ''], ['SpiceJet', 'SG', 'IN', 'spicejet.com', ''],
    ['PIA', 'PK', 'PK', 'piac.com.pk', ''], ['Biman Bangladesh', 'BG', 'BD', 'biman-airlines.com', ''],
    ['Air China', 'CA', 'CN', 'airchina.com', 'Star Alliance'], ['China Eastern', 'MU', 'CN', 'ceair.com', 'SkyTeam'],
    ['China Southern', 'CZ', 'CN', 'csair.com', 'SkyTeam'], ['Hainan Airlines', 'HU', 'CN', 'hainanairlines.com', ''],
    ['ANA', 'NH', 'JP', 'ana.co.jp', 'Star Alliance'], ['Japan Airlines', 'JL', 'JP', 'jal.com', 'Oneworld'],
    ['ZIPAIR', 'ZG', 'JP', 'zipair.net', ''], ['Korean Air', 'KE', 'KR', 'koreanair.com', 'SkyTeam'],
    ['Asiana Airlines', 'OZ', 'KR', 'flyasiana.com', 'Star Alliance'], ['Singapore Airlines', 'SQ', 'SG', 'singaporeair.com', 'Star Alliance'],
    ['Malaysia Airlines', 'MH', 'MY', 'malaysiaairlines.com', 'Oneworld'], ['Thai Airways', 'TG', 'TH', 'thaiairways.com', 'Star Alliance'],
    ['Vietnam Airlines', 'VN', 'VN', 'vietnamairlines.com', 'SkyTeam'], ['Philippine Airlines', 'PR', 'PH', 'philippineairlines.com', ''],
    ['Garuda Indonesia', 'GA', 'ID', 'garuda-indonesia.com', 'SkyTeam'], ['Scoot', 'TR', 'SG', 'flyscoot.com', ''],
    ['AirAsia', 'AK', 'MY', 'airasia.com', ''], ['Cathay Pacific', 'CX', 'HK', 'cathaypacific.com', 'Oneworld'],
    ['Qantas', 'QF', 'AU', 'qantas.com', 'Oneworld'],
    ['Virgin Australia', 'VA', 'AU', 'virginaustralia.com', ''], ['Air New Zealand', 'NZ', 'NZ', 'airnewzealand.co.nz', 'Star Alliance'],
    ['Fiji Airways', 'FJ', 'FJ', 'fijiairways.com', 'Oneworld'], ['Air Astana', 'KC', 'KZ', 'airastana.com', ''],
    ['Uzbekistan Airways', 'HY', 'UZ', 'uzairways.com', ''], ['Azerbaijan Airlines', 'J2', 'AZ', 'azal.az', '']
  ].map((r) => ({ name: r[0], code: r[1], cc: r[2], domain: r[3], alliance: r[4] }));

  const CABINS = [
    { id: 'economy', label: 'Economy', mult: 1 },
    { id: 'premium', label: 'Premium economy', mult: 1.7 },
    { id: 'business', label: 'Business', mult: 3.1 },
    { id: 'first', label: 'First', mult: 4.8 }
  ];

  /* One-way economy bands by great-circle distance (km): [maxKm, low, high] */
  const BANDS = [
    [800, 39, 99], [2000, 59, 159], [3500, 99, 259], [5500, 149, 379],
    [8000, 229, 549], [11000, 279, 659], [14000, 329, 749], [Infinity, 379, 849]
  ];

  function haversineKm(a, b) {
    const R = 6371;
    const dLat = ((b.lat - a.lat) * Math.PI) / 180;
    const dLon = ((b.lon - a.lon) * Math.PI) / 180;
    const la1 = (a.lat * Math.PI) / 180;
    const la2 = (b.lat * Math.PI) / 180;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  function bandFor(km) {
    return BANDS.find((b) => km <= b[0]) || BANDS[BANDS.length - 1];
  }

  function priceRange(km, cabin, tripType) {
    const band = bandFor(km);
    const mult = (CABINS.find((c) => c.id === cabin) || CABINS[0]).mult;
    let low = band[1] * mult;
    let high = band[2] * mult;
    if (tripType === 'roundtrip') { low *= 1.65; high *= 1.8; }
    return [Math.round(low / 5) * 5, Math.round(high / 5) * 5];
  }

  function formatDuration(km) {
    const mins = Math.round(km / 13.25 + 55);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }

  function stopsHint(km) {
    if (km < 2500) return 'Nonstop flights are widely available on this distance';
    if (km < 6000) return 'Nonstops are common on major city pairs; 1-stop options often cost less';
    if (km < 10000) return 'Expect a 1-stop itinerary on most routes';
    return 'Long-haul: 1-stop typical, some nonstops on flagship routes';
  }

  function airlinesFor(from, to, km) {
    const picked = [];
    const seen = new Set();
    const push = (a, why) => {
      if (!a || seen.has(a.code + a.name)) return;
      seen.add(a.code + a.name);
      picked.push({ ...a, why });
    };
    AIRLINES.filter((a) => a.cc === from.cc).slice(0, 3).forEach((a) => push(a, `Home carrier · ${from.country}`));
    AIRLINES.filter((a) => a.cc === to.cc).slice(0, 3).forEach((a) => push(a, `Home carrier · ${to.country}`));
    if (km && km > 7000) {
      ['Qatar Airways', 'Emirates', 'Turkish Airlines', 'Singapore Airlines', 'Cathay Pacific']
        .map((n) => AIRLINES.find((a) => a.name === n))
        .forEach((a) => push(a, 'Major long-haul connecting carrier'));
    }
    const alliances = new Set(picked.map((a) => a.alliance).filter(Boolean));
    alliances.forEach((al) => {
      AIRLINES.filter((a) => a.alliance === al).slice(0, 2).forEach((a) => push(a, `${al} partner`));
    });
    if (picked.length < 3) {
      ['Emirates', 'Qatar Airways', 'Turkish Airlines', 'Singapore Airlines', 'Lufthansa']
        .map((n) => AIRLINES.find((a) => a.name === n))
        .forEach((a) => push(a, 'Major connecting carrier to check'));
    }
    return picked.slice(0, 8);
  }

  function googleFlightsUrl(from, to, airlineName) {
    const q = airlineName
      ? `Flights from ${from.city} to ${to.city} on ${airlineName}`
      : `Flights from ${from.city} (${from.iata}) to ${to.city} (${to.iata})`;
    return `https://www.google.com/travel/flights?q=${encodeURIComponent(q)}`;
  }

  function skyscannerUrl(from, to) {
    return `https://www.skyscanner.com/transport/flights/${from.iata.toLowerCase()}/${to.iata.toLowerCase()}/`;
  }

  function kayakUrl(from, to) {
    return `https://www.kayak.com/flights/${from.iata}-${to.iata}`;
  }


  function isoPlus(days) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function prettyDate(iso) {
    const d = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function skyDate(iso) { return iso ? iso.replace(/-/g, '').slice(2) : ''; }

  function cabinSky(cabin) {
    return { economy: 'economy', premium: 'premium_economy', business: 'business', first: 'first' }[cabin] || 'economy';
  }

  function googleDatedUrl(from, to, opts, airlineName) {
    const parts = [`Flights from ${from.city} (${from.iata}) to ${to.city} (${to.iata})`];
    if (opts.depart) parts.push(`departing ${prettyDate(opts.depart)}`);
    if (opts.tripType === 'roundtrip' && opts.return) parts.push(`returning ${prettyDate(opts.return)}`);
    parts.push(`for ${opts.travelers} adult${opts.travelers > 1 ? 's' : ''}`);
    const cabinLabel = (CABINS.find((c) => c.id === opts.cabin) || CABINS[0]).label;
    parts.push(`in ${cabinLabel}`);
    if (airlineName) parts.push(`on ${airlineName}`);
    return `https://www.google.com/travel/flights?q=${encodeURIComponent(parts.join(' '))}&hl=en&gl=US&curr=USD`;
  }

  function skyscannerDatedUrl(from, to, opts) {
    const dep = skyDate(opts.depart);
    const ret = opts.tripType === 'roundtrip' ? skyDate(opts.return) : '';
    const dates = ret ? `${dep}/${ret}` : dep;
    return `https://www.skyscanner.com/transport/flights/${from.iata.toLowerCase()}/${to.iata.toLowerCase()}/${dates}/?adults=${opts.travelers}&cabinclass=${cabinSky(opts.cabin)}`;
  }

  function kayakDatedUrl(from, to, opts, host) {
    const cabin = opts.cabin || 'economy';
    const ret = opts.tripType === 'roundtrip' && opts.return ? `/${opts.return}` : '';
    return `https://${host}/flights/${from.iata}-${to.iata}/${opts.depart}${ret}/${opts.travelers}adults/${cabin}?sort=price_a`;
  }

  function expediaDatedUrl(from, to, opts) {
    const fmt = (iso) => {
      const d = new Date(`${iso}T12:00:00`);
      return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}TANYT`;
    };
    let url = `https://www.expedia.com/Flights-Search?flightType=${opts.tripType === 'roundtrip' ? 'roundtrip' : 'oneway'}&mode=search&tripType=${opts.tripType === 'roundtrip' ? 'roundtrip' : 'oneway'}&leg1=from:${from.iata},to:${to.iata},departure:${fmt(opts.depart)}`;
    if (opts.tripType === 'roundtrip' && opts.return) {
      url += `&leg2=from:${to.iata},to:${from.iata},departure:${fmt(opts.return)}`;
    }
    url += `&passengers=children:0,adults:${opts.travelers},seniors:0,infantinlap:N&options=sortby:price`;
    return url;
  }

  function renderPlan(plan) {
    const host = $('worldResults');
    if (!host) return;
    const { from, to, cabin, tripType, travelers } = plan;
    const depart = plan.depart || isoPlus(21);
    const ret = tripType === 'roundtrip' ? (plan.return || isoPlus(28)) : '';
    const opts = { depart, return: ret, cabin, tripType, travelers };
    const cabinLabel = (CABINS.find((c) => c.id === cabin) || CABINS[0]).label;
    const km = haversineKm(from, to);
    const miles = km * 0.621371;

    const offers = [
      { name: 'Google Flights', desc: 'Live airline prices side by side — pick a flight and book with the airline at checkout.', url: googleDatedUrl(from, to, opts) },
      { name: 'Skyscanner', desc: `Dated search ${from.iata.toUpperCase()} → ${to.iata.toUpperCase()} for ${travelers} traveler(s).`, url: skyscannerDatedUrl(from, to, opts) },
      { name: 'Kayak', desc: 'Cheapest live fares first — then through to the airline to pay.', url: kayakDatedUrl(from, to, opts, 'www.kayak.com') },
      { name: 'Momondo', desc: 'Live fares across airlines and agencies for your exact dates.', url: `https://www.momondo.com/flight-search/${from.iata}-${to.iata}/${opts.depart}${opts.tripType === 'roundtrip' && opts.return ? `/${opts.return}` : ''}/${opts.travelers}adults/${opts.cabin}?sort=price_a` },
      { name: 'Expedia', desc: 'Bundle flight + hotel savings, pay securely on Expedia.', url: expediaDatedUrl(from, to, opts) }
    ];

    const offerCards = offers.map((o) => `
      <article class="offer-card">
        <h3>${esc(o.name)}</h3>
        <p>${esc(o.desc)}</p>
        <a class="btn btn--primary btn--sm" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">See live prices &amp; book <svg class="ico" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>
      </article>`).join('');

    const lines = airlinesFor(from, to, km).map((a) => {
      const gf = googleDatedUrl(from, to, opts, a.name);
      return `
        <article class="airline-card">
          <div class="airline-head">
            <span class="partner-mark airline-mark">${esc(a.code)}</span>
            <div>
              <h3>${esc(a.name)}</h3>
              <p>${esc(a.why)}${a.alliance ? ` · ${esc(a.alliance)}` : ''}</p>
            </div>
          </div>
          <div class="airline-actions">
            <a class="btn btn--primary btn--sm" href="${esc(gf)}" target="_blank" rel="noopener noreferrer">Live fares with ${esc(a.name)} <svg class="ico" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>
            <a class="btn btn--outline btn--sm" href="https://${esc(a.domain)}" target="_blank" rel="noopener noreferrer">Official site</a>
          </div>
        </article>`;
    }).join('');

    const datesLine = tripType === 'roundtrip'
      ? `Depart ${prettyDate(depart)} → Return ${prettyDate(ret)}`
      : `Depart ${prettyDate(depart)} · one-way`;

    host.innerHTML = `
      <div class="route-summary">
        <div class="route-main">
          <p class="route-eyebrow">Live offers · ${esc(cabinLabel)} · ${travelers} traveler${travelers > 1 ? 's' : ''}</p>
          <h3 class="route-title">${esc(from.city)} <span class="route-code">(${esc(from.iata)})</span> <svg class="ico" aria-hidden="true"><use href="#i-arrow-right"/></svg> ${esc(to.city)} <span class="route-code">(${esc(to.iata)})</span></h3>
          <p class="route-sub">${esc(from.name)} → ${esc(to.name)} · ${esc(from.country)} to ${esc(to.country)}</p>
          <div class="route-stats">
            <span><strong>${Math.round(km).toLocaleString('en-US')} km</strong> · ${Math.round(miles).toLocaleString('en-US')} mi</span>
            <span><strong>~${formatDuration(km)}</strong> flight time</span>
            <span>${esc(stopsHint(km))}</span>
          </div>
          <p class="route-price">${esc(datesLine)}</p>
          <p class="route-note">No estimated prices here — every button below opens a real booking page for these exact dates, cabin and travelers. You choose your flight and pay on the provider or airline's site; Life$ave never handles payment.</p>
        </div>
        <div class="route-actions">
          <a class="btn btn--primary" href="${esc(googleDatedUrl(from, to, opts))}" target="_blank" rel="noopener noreferrer">Book this flight — live prices <svg class="ico" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>
          <a class="btn btn--outline" href="${esc(skyscannerDatedUrl(from, to, opts))}" target="_blank" rel="noopener noreferrer">Skyscanner live search <svg class="ico" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>
          <a class="btn btn--outline" href="${esc(expediaDatedUrl(from, to, opts))}" target="_blank" rel="noopener noreferrer">Expedia live search <svg class="ico" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>
        </div>
      </div>

      <div class="direct-card offers-card">
        <h3>Live flight offers for your dates</h3>
        <p class="direct-sub">${esc(datesLine)} · ${esc(cabinLabel)} · ${travelers} traveler${travelers > 1 ? 's' : ''} — prices update on the provider page when you open it.</p>
        <div class="offers-grid">${offerCards}</div>
      </div>

      <div id="plannerLiveFares" class="direct-card livefares-card" hidden></div>

      <div class="direct-card airlines-card">
        <h3>Book direct with the airline</h3>
        <p class="direct-sub">Live fares filtered to each airline first (via Google Flights, which hands off to the airline's own checkout), plus a link to the airline's official site. No middleman markup — changes and refunds handled by the carrier itself.</p>
        <div class="airline-grid">${lines}</div>
      </div>`;
  }

  function planFlight(options = {}) {
    const from = UTIL.find(options.from);
    const to = UTIL.find(options.to);
    const UI = window.LifeSaveUI;
    if (!from || !to) {
      if (UI) UI.showToast('Pick an airport for both From and To (try a city name or code like JFK).');
      return false;
    }
    if (from.iata === to.iata) {
      if (UI) UI.showToast('From and To are the same airport — pick two different places.');
      return false;
    }
    const travelers = Math.min(9, Math.max(1, Number(options.travelers) || 1));
    const plan = {
      from, to,
      cabin: options.cabin || 'economy',
      tripType: options.tripType || 'roundtrip',
      travelers,
      depart: options.depart || isoPlus(21),
      return: options.return || (options.tripType === 'oneway' ? '' : isoPlus(28))
    };

    const wf = $('wfFrom'), wt = $('wfTo');
    if (wf) wf.value = UTIL.label(from);
    if (wt) wt.value = UTIL.label(to);
    const wc = $('wfCabin'); if (wc) wc.value = plan.cabin;
    const wtrip = $('wfTrip'); if (wtrip) wtrip.value = plan.tripType;
    const wtr = $('wfTravelers'); if (wtr) wtr.value = String(travelers);
    const wdep = $('wfDepart'); if (wdep) wdep.value = plan.depart;
    const wret = $('wfReturn'); if (wret) { wret.value = plan.return || ''; wret.disabled = plan.tripType === 'oneway'; }

    renderPlan(plan);
    try { window.LifeSaveLiveFares?.mountPlanner(plan); } catch (e) { /* feed UI is progressive enhancement */ }
    const host = $('worldResults');
    if (host) host.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return true;
  }

  function initDatalist() {
    const list = $('airportList');
    if (!list) return;
    list.innerHTML = AIRPORTS.map((a) => {
      const label = UTIL.label(a);
      return `<option value="${esc(label)}">${esc(a.name)}</option>`;
    }).join('');
  }

  function initForm() {
    const form = $('worldForm');
    if (!form) return;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      planFlight({
        from: $('wfFrom') ? $('wfFrom').value : '',
        to: $('wfTo') ? $('wfTo').value : '',
        cabin: $('wfCabin') ? $('wfCabin').value : 'economy',
        tripType: $('wfTrip') ? $('wfTrip').value : 'roundtrip',
        travelers: $('wfTravelers') ? Number($('wfTravelers').value) : 1,
        depart: $('wfDepart') ? $('wfDepart').value : '',
        return: $('wfReturn') ? $('wfReturn').value : ''
      });
    });
    const swap = $('worldSwap');
    if (swap) {
      swap.addEventListener('click', () => {
        const wf = $('wfFrom'), wt = $('wfTo');
        if (!wf || !wt) return;
        const tmp = wf.value; wf.value = wt.value; wt.value = tmp;
        const from = UTIL.find(wf.value), to = UTIL.find(wt.value);
        if (from && to && from.iata !== to.iata) {
          planFlight({
            from: UTIL.label(from), to: UTIL.label(to),
            cabin: $('wfCabin') ? $('wfCabin').value : 'economy',
            tripType: $('wfTrip') ? $('wfTrip').value : 'roundtrip',
            travelers: $('wfTravelers') ? Number($('wfTravelers').value) : 1,
            depart: $('wfDepart') ? $('wfDepart').value : '',
            return: $('wfReturn') ? $('wfReturn').value : ''
          });
        }
      });
    }
  }

  function initWorldDates() {
    const dep = $('wfDepart'), ret = $('wfReturn'), trip = $('wfTrip');
    if (dep && !dep.value) dep.value = isoPlus(21);
    if (ret && !ret.value) ret.value = isoPlus(28);
    if (dep) dep.min = isoPlus(0);
    const syncTrip = () => { if (ret) ret.disabled = !trip || trip.value === 'oneway'; };
    if (trip) trip.addEventListener('change', syncTrip);
    syncTrip();
  }

  initDatalist();
  initForm();
  initWorldDates();

  /* Default example so the section never looks empty. */
  const host = $('worldResults');
  if (host && UTIL.byIata.get('JFK') && UTIL.byIata.get('DPS')) {
    renderPlan({
      from: UTIL.byIata.get('JFK'), to: UTIL.byIata.get('DPS'),
      cabin: 'economy', tripType: 'roundtrip', travelers: 1,
      depart: isoPlus(21), return: isoPlus(28)
    });
  }

  window.LifeSaveWorld = { planFlight, airlinesFor, haversineKm, priceRange, AIRLINES, googleDatedUrl, skyscannerDatedUrl, kayakDatedUrl, expediaDatedUrl };
})();
