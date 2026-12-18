/* ==========================================================================
   Life$ave — deals explorer
   Filtering, sorting, saved shortlist and the deal-detail modal handoff.
   ========================================================================== */
(function () {
  'use strict';

  const data = window.LIFESAVE_DATA;
  if (!data || !Array.isArray(data.deals)) return;

  const $ = (id) => document.getElementById(id);
  const UI = window.LifeSaveUI || null;
  const PAGE_SIZE = 8;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const money = (value) => '$' + Math.round(Number(value) || 0).toLocaleString('en-US');
  const number = (value) => (Number(value) || 0).toLocaleString('en-US');
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
  const normalize = (value) => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  const dealById = new Map(data.deals.map((deal) => [deal.id, deal]));
  const categoryLabels = { all: 'deals', flights: 'flights', stays: 'stays', cars: 'cars', rides: 'rides' };

  const state = {
    category: 'all',
    sort: 'recommended',
    query: null,
    savedOnly: false,
    seasonOnly: false,
    visible: PAGE_SIZE
  };

  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function windowMonths(win) {
    if (!win) return null;
    const found = [...String(win).toLowerCase().matchAll(/jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/g)]
      .map((m) => MONTHS[m[0]]);
    if (!found.length) return null;
    if (found.length === 1) return found;
    const [a, b] = found;
    const set = new Set();
    if (a <= b) { for (let m = a; m <= b; m += 1) set.add(m); }
    else { for (let m = a; m <= 12; m += 1) set.add(m); for (let m = 1; m <= b; m += 1) set.add(m); }
    return [...set];
  }
  const CURRENT_MONTH = new Date().getMonth() + 1;

  function bannerBookingLink(query) {
    if (!query) return '';
    const enc = encodeURIComponent;
    if (query.category === 'stays' && query.city) {
      const ci = query.checkin ? `&checkin=${query.checkin}` : '';
      const co = query.checkout ? `&checkout=${query.checkout}` : '';
      const guests = query.guests ? `&group_adults=${query.guests}` : '';
      return ` <a class="banner-link" href="https://www.booking.com/searchresults.html?ss=${enc(query.city)}${ci}${co}${guests}&no_rooms=1" target="_blank" rel="noopener noreferrer">See live stays for your dates on Booking.com</a>`;
    }
    if (query.category === 'cars' && query.city) {
      return ` <a class="banner-link" href="https://www.discovercars.com/" target="_blank" rel="noopener noreferrer">See live car prices on Discover Cars</a>`;
    }
    return '';
  }

  const els = {};

  function typeIcon(deal) {
    if (deal.category === 'flights') return 'i-plane';
    if (deal.category === 'stays') return deal.kind === 'airbnb' ? 'i-home' : 'i-hotel';
    if (deal.category === 'cars') return 'i-car';
    return 'i-ride';
  }

  function unitText(unit) {
    if (!unit) return '';
    if (unit === 'round trip') return 'round trip';
    if (unit === 'ride') return 'per ride';
    return 'per ' + unit;
  }

  function matchesQuery(deal, query) {
    if (query.category && deal.category !== query.category) return false;

    if (query.category === 'flights') {
      return deal.originCode === query.originCode && deal.destCode === query.destCode;
    }

    if (query.category === 'stays') {
      if (query.stayKind && query.stayKind !== 'all' && deal.kind !== query.stayKind) return false;
      if (query.city) {
        const needle = normalize(query.city);
        if (needle && !(deal.searchTerms.includes(needle) || needle.includes(normalize(deal.city)))) return false;
      }
      return true;
    }

    if (query.category === 'cars') {
      if (query.carType && query.carType !== 'all' && deal.carType !== query.carType) return false;
      if (query.city) {
        const needle = normalize(query.city);
        if (needle && !(deal.searchTerms.includes(needle) || needle.includes(normalize(deal.city)))) return false;
      }
      return true;
    }

    return true;
  }

  function getFiltered() {
    let list = data.deals.slice();

    if (state.savedOnly && UI) {
      list = list.filter((deal) => UI.isSaved(deal.id));
    }

    if (state.query) {
      list = list.filter((deal) => matchesQuery(deal, state.query));
    } else if (state.category !== 'all') {
      list = list.filter((deal) => deal.category === state.category);
    }

    if (state.seasonOnly) {
      list = list.filter((deal) => {
        const months = windowMonths(deal.window);
        return months && months.includes(CURRENT_MONTH);
      });
    }

    return list;
  }

  function sortDeals(list) {
    const sorted = list.slice();
    if (state.sort === 'price-asc') {
      sorted.sort((a, b) => a.price - b.price || b.rating - a.rating);
    } else if (state.sort === 'savings') {
      sorted.sort((a, b) => (b.oldPrice - b.price) - (a.oldPrice - a.price));
    } else if (state.sort === 'rating') {
      sorted.sort((a, b) => b.rating - a.rating || a.price - b.price);
    }
    return sorted;
  }

  function dealCard(deal) {
    const saved = UI ? UI.isSaved(deal.id) : false;
    const heartLabel = saved ? `Remove from saved: ${deal.title}` : `Save deal: ${deal.title}`;
    const hasOld = Number(deal.oldPrice) > Number(deal.price);

    return `
      <article class="deal-card" data-open="${esc(deal.id)}">
        <div class="deal-media">
          <img src="${esc(deal.image)}" alt="${esc(deal.city)} — ${esc(deal.title)}" loading="lazy" decoding="async">
          <div class="deal-badges">
            <span class="badge badge--save">${esc(deal.badge)}</span>
            ${deal.tag ? `<span class="badge badge--tag">${esc(deal.tag)}</span>` : ''}
          </div>
          <button class="heart-btn${saved ? ' is-saved' : ''}" type="button" data-save="${esc(deal.id)}" aria-pressed="${saved}" aria-label="${esc(heartLabel)}">
            <svg class="ico" aria-hidden="true"><use href="#i-heart"></use></svg>
          </button>
          <button class="deal-open" type="button" data-open="${esc(deal.id)}" aria-label="View ${esc(deal.title)} details"></button>
        </div>
        <div class="deal-body">
          <div class="deal-meta">
            <span class="deal-type"><svg class="ico" aria-hidden="true"><use href="#${typeIcon(deal)}"></use></svg>${esc(deal.kindLabel)}</span>
            <span class="deal-rating" title="Provider listing rating — read real reviews on the partner site"><svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg>${Number(deal.rating).toFixed(1)} <span>(${number(deal.reviews)} via ${esc(deal.provider)})</span></span>
          </div>
          <h3 class="deal-title">${esc(deal.title)}</h3>
          <p class="deal-sub"><svg class="ico" aria-hidden="true"><use href="#i-pin"></use></svg><span>${esc(deal.subtitle)}</span></p>
          <div class="deal-foot">
            <div class="deal-price">
              <span class="price-now">${money(deal.price)}</span>
              ${hasOld ? `<span class="price-old">${money(deal.oldPrice)}</span>` : ''}
              <span class="price-unit">${esc(unitText(deal.unit))}</span>
            </div>
            <button class="btn btn--dark deal-cta" type="button" data-open="${esc(deal.id)}">View <svg class="ico" aria-hidden="true"><use href="#i-arrow-right"></use></svg></button>
          </div>
        </div>
      </article>
    `;
  }

  function updatePills() {
    const active = state.query ? state.query.category : state.category;
    document.querySelectorAll('.filter-pill[data-category]').forEach((pill) => {
      const on = pill.dataset.category === active;
      pill.classList.toggle('is-active', on);
      pill.setAttribute('aria-pressed', String(on));
    });
  }

  function updateBanner(count) {
    if (!els.banner) return;

    if (state.savedOnly) {
      els.banner.hidden = false;
      els.banner.classList.add('results-banner--saved');
      const label = state.category === 'all' ? 'deals' : categoryLabels[state.category];
      els.bannerText.innerHTML = `Saved ${esc(label)} · <strong>${count}</strong> ${count === 1 ? 'deal' : 'deals'} in your shortlist`;
      if (els.bannerClear) els.bannerClear.textContent = 'Show all deals';
      return;
    }

    if (state.query) {
      els.banner.hidden = false;
      els.banner.classList.remove('results-banner--saved');
      els.bannerText.innerHTML = `${esc(state.query.label)} · <strong>${count}</strong> ${count === 1 ? 'match' : 'matches'}${bannerBookingLink(state.query)}`;
      if (els.bannerClear) els.bannerClear.textContent = 'Clear filters';
      return;
    }

    els.banner.hidden = true;
    els.banner.classList.remove('results-banner--saved');
  }

  function updateEmptyCopy(count) {
    if (count > 0 || !els.emptyTitle || !els.emptyText) return;

    let title = 'No exact matches — yet.';
    let text = 'No deals in our collected ranges match that combination. Try another option or explore everything.';

    if (state.savedOnly) {
      const savedTotal = UI ? UI.getSavedCount() : 0;
      title = savedTotal > 0 ? 'Nothing saved in this filter.' : 'No saved deals yet.';
      text = savedTotal > 0
        ? 'Try another category, or tap “Show all deals” to keep browsing.'
        : 'Tap the heart on any deal to keep it here for later. Your shortlist is stored on this device.';
    } else if (state.query) {
      title = 'No matches for that search.';
      text = 'Try a different city, route or vehicle type — or clear the filters to explore every live deal.';
    }

    els.emptyTitle.textContent = title;
    els.emptyText.textContent = text;
    if (els.emptyClearBtn) els.emptyClearBtn.textContent = state.savedOnly ? 'Show all deals' : 'Clear filters';
  }

  function render() {
    if (!els.grid) return;

    const filtered = getFiltered();
    const sorted = sortDeals(filtered);
    const visible = sorted.slice(0, state.visible);
    const hasDeals = filtered.length > 0;

    els.grid.innerHTML = visible.map(dealCard).join('');
    els.grid.hidden = !hasDeals;
    if (els.empty) els.empty.hidden = hasDeals;
    if (els.footer) els.footer.hidden = !hasDeals;

    updatePills();
    updateBanner(filtered.length);
    updateEmptyCopy(filtered.length);

    if (hasDeals) {
      const remaining = filtered.length - visible.length;
      if (els.shown) {
        els.shown.innerHTML = `Showing <strong>${visible.length}</strong> of ${filtered.length} ${filtered.length === 1 ? 'deal' : 'deals'}`;
      }
      if (els.showMore) {
        els.showMore.hidden = remaining <= 0;
        if (remaining > 0) {
          els.showMore.innerHTML = `Show ${Math.min(PAGE_SIZE, remaining)} more ${remaining === 1 ? 'deal' : 'deals'} <svg class="ico" aria-hidden="true"><use href="#i-chevron-down"></use></svg>`;
        }
      }
    }
  }

  function syncHearts() {
    if (!UI || !els.grid) return;
    els.grid.querySelectorAll('[data-save]').forEach((button) => {
      const deal = dealById.get(button.dataset.save);
      const saved = UI.isSaved(button.dataset.save);
      button.classList.toggle('is-saved', saved);
      button.setAttribute('aria-pressed', String(saved));
      if (deal) {
        button.setAttribute('aria-label', `${saved ? 'Remove from saved' : 'Save deal'}: ${deal.title}`);
      }
    });
  }

  function updateSavedHeader() {
    const button = $('savedBtn');
    if (!button || !UI) return;
    const count = UI.getSavedCount();
    button.setAttribute('aria-pressed', String(state.savedOnly));
    button.setAttribute('aria-label', state.savedOnly ? `Saved deals (${count}) — currently showing` : `Saved deals (${count})`);
  }

  function scrollToDeals() {
    const target = $('deals');
    if (target) {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function applySearch(query) {
    if (!query || !query.category) return;
    state.query = query;
    state.category = query.category;
    state.savedOnly = false;
    state.visible = PAGE_SIZE;
    render();
    updateSavedHeader();
    scrollToDeals();
  }

  function clearFilters() {
    state.query = null;
    state.category = 'all';
    state.savedOnly = false;
    state.seasonOnly = false;
    const seasonToggle = $('seasonToggle');
    if (seasonToggle) seasonToggle.checked = false;
    state.visible = PAGE_SIZE;
    render();
    updateSavedHeader();
  }

  function showSaved() {
    state.savedOnly = true;
    state.query = null;
    state.category = 'all';
    state.visible = PAGE_SIZE;
    render();
    updateSavedHeader();
    if (UI && UI.getSavedCount() === 0) {
      UI.showToast('No saved deals yet — tap a heart to start your shortlist.');
    }
    scrollToDeals();
  }

  function init() {
    Object.assign(els, {
      grid: $('dealsGrid'),
      empty: $('dealsEmpty'),
      emptyTitle: $('emptyTitle'),
      emptyText: $('emptyText'),
      emptyClearBtn: $('emptyClearBtn'),
      emptyBrowseBtn: $('emptyBrowseBtn'),
      banner: $('resultsBanner'),
      bannerText: $('resultsBannerText'),
      bannerClear: $('clearFiltersBtn'),
      shown: $('dealsShown'),
      showMore: $('showMoreBtn'),
      footer: $('dealsFooter'),
      sort: $('dealSort'),
      filters: $('categoryFilters'),
      savedBtn: $('savedBtn')
    });

    if (!els.grid) return;

    document.querySelectorAll('.pill-count[data-count]').forEach((node) => {
      const key = node.dataset.count;
      const count = key === 'all'
        ? data.deals.length
        : data.deals.filter((deal) => deal.category === key).length;
      node.textContent = String(count);
    });

    els.sort?.addEventListener('change', () => {
      state.sort = els.sort.value;
      state.visible = PAGE_SIZE;
      render();
    });

    els.filters?.addEventListener('click', (event) => {
      const pill = event.target.closest('[data-category]');
      if (!pill) return;
      state.query = null;
      state.category = pill.dataset.category;
      state.visible = PAGE_SIZE;
      render();
    });

    els.showMore?.addEventListener('click', () => {
      state.visible += PAGE_SIZE;
      render();
    });

    els.bannerClear?.addEventListener('click', clearFilters);
    els.emptyClearBtn?.addEventListener('click', clearFilters);
    els.emptyBrowseBtn?.addEventListener('click', clearFilters);

    els.savedBtn?.addEventListener('click', () => {
      if (state.savedOnly) {
        state.savedOnly = false;
        render();
        updateSavedHeader();
      } else {
        showSaved();
      }
    });

    $('footerSaved')?.addEventListener('click', showSaved);

    document.querySelectorAll('[data-footer-cat]').forEach((button) => {
      button.addEventListener('click', () => {
        state.query = null;
        state.category = button.dataset.footerCat;
        state.savedOnly = false;
        state.visible = PAGE_SIZE;
        render();
        updateSavedHeader();
        scrollToDeals();
      });
    });

    $('showdownExplore')?.addEventListener('click', () => {
      const city = $('stayCity')?.value || 'Lisbon';
      window.LifeSaveSearch?.prepareStay(city);
      applySearch({ category: 'stays', city, stayKind: 'all', label: `${city} stays` });
    });

    document.addEventListener('click', (event) => {
      const saveButton = event.target.closest('[data-save]');
      if (saveButton) {
        event.preventDefault();
        event.stopPropagation();
        if (UI) UI.toggleSaved(saveButton.dataset.save);
        return;
      }

      const opener = event.target.closest('[data-open]');
      if (opener && UI) {
        const deal = dealById.get(opener.dataset.open);
        if (deal) {
          const ctx = { ...(state.query || {}), lastFlight: window.LifeSaveLastFlightSearch, lastStay: window.LifeSaveLastStaySearch };
          UI.openDeal(deal, ctx);
        }
      }
    });

    document.addEventListener('lifesave:saved-change', () => {
      syncHearts();
      updateSavedHeader();
      if (state.savedOnly) render();
    });

    const seasonToggle = $('seasonToggle');
    const seasonMonth = $('seasonMonth');
    if (seasonMonth) seasonMonth.textContent = new Date().toLocaleDateString('en-US', { month: 'short' });
    seasonToggle?.addEventListener('change', () => {
      state.seasonOnly = seasonToggle.checked;
      state.visible = PAGE_SIZE;
      render();
    });

    updateSavedHeader();
    render();
  }

  window.LifeSaveDeals = { applySearch, clearFilters, showSaved };
  init();
})();
