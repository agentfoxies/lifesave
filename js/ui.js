/* ==========================================================================
   Life$ave — shared UI: saved shortlist, deal modal, nav, newsletter, toasts
   ========================================================================== */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const STORAGE_KEY = 'lifesave_saved_v1';
  const EMAIL_KEY = 'lifesave_alerts_email';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));

  const money = (value) => '$' + Math.round(Number(value) || 0).toLocaleString('en-US');
  const number = (value) => (Number(value) || 0).toLocaleString('en-US');

  function safeRead(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw == null ? fallback : raw;
    } catch (error) {
      return fallback;
    }
  }

  function safeWrite(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      /* Storage can be unavailable in private modes; the session still works. */
    }
  }

  /* ---------- Saved shortlist ---------- */
  let saved = new Set();
  try {
    const parsed = JSON.parse(safeRead(STORAGE_KEY, '[]'));
    if (Array.isArray(parsed)) saved = new Set(parsed.filter((id) => typeof id === 'string'));
  } catch (error) {
    saved = new Set();
  }

  function persistSaved() {
    safeWrite(STORAGE_KEY, JSON.stringify([...saved]));
  }

  function updateSavedCount() {
    const count = $('savedCount');
    const button = $('savedBtn');
    if (count) count.textContent = String(saved.size);
    if (button && button.getAttribute('aria-pressed') !== 'true') {
      button.setAttribute('aria-label', `Saved deals (${saved.size})`);
    }
  }

  function isSaved(id) {
    return saved.has(id);
  }

  function toggleSaved(id) {
    const willSave = !saved.has(id);
    if (willSave) saved.add(id);
    else saved.delete(id);
    persistSaved();
    updateSavedCount();
    updateModalSaveState();
    showToast(willSave ? 'Saved to your shortlist.' : 'Removed from your shortlist.');
    document.dispatchEvent(new CustomEvent('lifesave:saved-change', { detail: { id, saved: willSave } }));
    return willSave;
  }

  /* ---------- Toasts ---------- */
  function showToast(message) {
    const region = $('toastRegion');
    if (!region) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#i-check"></use></svg><span>${escapeHtml(message)}</span>`;
    region.appendChild(toast);
    window.requestAnimationFrame(() => toast.classList.add('is-visible'));
    window.setTimeout(() => {
      toast.classList.remove('is-visible');
      window.setTimeout(() => toast.remove(), 300);
    }, 3200);
  }

  /* ---------- Deal modal ---------- */
  const modal = $('dealModal');
  const modalDialog = modal ? modal.querySelector('.modal-dialog') : null;
  const modalClose = modal ? modal.querySelector('.modal-close') : null;
  const modalSaveBtn = $('modalSaveBtn');
  const palette = ['#147d76', '#e75535', '#102a28', '#b07612', '#4c6b8a', '#7a4f8a'];
  let currentDeal = null;
  let lastFocused = null;

  function initials(name) {
    return String(name)
      .replace(/\.com$/i, '')
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }

  function updateModalSaveState() {
    if (!modalSaveBtn || !currentDeal) return;
    const active = isSaved(currentDeal.id);
    modalSaveBtn.classList.toggle('is-saved', active);
    modalSaveBtn.setAttribute('aria-pressed', String(active));
    const label = $('modalSaveLabel');
    if (label) label.textContent = active ? 'Saved to your list' : 'Save this deal';
  }

  function datedPartnerUrl(partner, deal, ctx) {
    const enc = encodeURIComponent;
    const name = String(partner || '').toLowerCase();
    const lastFlight = ctx && ctx.lastFlight ? ctx.lastFlight : null;
    const lastStay = ctx && ctx.lastStay ? ctx.lastStay : null;
    const cat = deal.category;

    if (cat === 'flights') {
      const dep = (lastFlight && lastFlight.depart) || '';
      const ret = (lastFlight && lastFlight.return) || '';
      const pax = (lastFlight && lastFlight.travelers) || 1;
      const cabin = (lastFlight && lastFlight.cabin) || 'economy';
      if (name.includes('google')) {
        const d = dep ? new Date(`${dep}T12:00:00`) : null;
        const depTxt = d && !Number.isNaN(d.getTime()) ? ` departing ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : '';
        return `https://www.google.com/travel/flights?q=${enc(`Flights from ${deal.originCity} to ${deal.city}${depTxt} for ${pax} adult(s) in ${cabin}`)}&hl=en&gl=US&curr=USD`;
      }
      if (name.includes('skyscanner')) {
        const sky = (iso) => iso ? iso.replace(/-/g, '').slice(2) : '';
        const dates = dep ? (ret ? `${sky(dep)}/${sky(ret)}` : sky(dep)) : '';
        const skyCabin = cabin === 'premium' ? 'premium_economy' : cabin;
        return `https://www.skyscanner.com/transport/flights/${String(deal.originCode).toLowerCase()}/${String(deal.destCode).toLowerCase()}/${dates}/?adults=${pax}&cabinclass=${skyCabin}`;
      }
      if (name.includes('kayak')) {
        const retPath = ret ? `/${ret}` : '';
        return dep
          ? `https://www.kayak.com/flights/${deal.originCode}-${deal.destCode}/${dep}${retPath}/${pax}adults/${cabin}?sort=price_a`
          : (deal.compare.find((o) => o.partner === partner) || {}).url || '#';
      }
    }

    if (cat === 'stays') {
      const checkin = (ctx && ctx.checkin) || (lastStay && lastStay.checkin) || '';
      const checkout = (ctx && ctx.checkout) || (lastStay && lastStay.checkout) || '';
      const guests = (ctx && ctx.guests) || (lastStay && lastStay.guests) || 2;
      const ci = checkin ? `&checkin=${checkin}` : '';
      const co = checkout ? `&checkout=${checkout}` : '';
      if (name.includes('booking')) {
        return `https://www.booking.com/searchresults.html?ss=${enc(`${deal.title}, ${deal.city}`)}${ci}${co}&group_adults=${guests}&no_rooms=1`;
      }
      if (name.includes('airbnb')) {
        return `https://www.airbnb.com/s/${enc(deal.city)}/homes?adults=${guests}${ci}${co}`;
      }
    }

    const found = (deal.compare || []).find((o) => o.partner === partner);
    return found ? found.url : '#';
  }

  function openDeal(deal, ctx) {
    if (!deal || !modal || !modalDialog) return;
    currentDeal = deal;
    lastFocused = document.activeElement;

    const image = $('modalImage');
    if (image) {
      image.src = deal.image;
      image.alt = `${deal.title} — ${deal.location}`;
    }

    const badges = $('modalBadges');
    if (badges) {
      badges.innerHTML = `<span class="badge badge--save">${escapeHtml(deal.badge)}</span>${deal.tag ? `<span class="badge badge--tag">${escapeHtml(deal.tag)}</span>` : ''}`;
    }

    const typeIcon = deal.category === 'flights' ? 'i-plane'
      : deal.category === 'stays' ? (deal.kind === 'airbnb' ? 'i-home' : 'i-hotel')
        : deal.category === 'cars' ? 'i-car' : 'i-ride';

    const type = $('modalType');
    if (type) type.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#${typeIcon}"></use></svg>${escapeHtml(deal.kindLabel)}`;

    const rating = $('modalRating');
    if (rating) rating.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg>${Number(deal.rating).toFixed(1)} <span>provider rating · ${number(deal.reviews)} on ${escapeHtml(deal.provider || 'partner')}</span>`;

    const title = $('modalTitle');
    if (title) title.textContent = deal.title;

    const sub = $('modalSub');
    if (sub) {
      sub.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#i-pin"></use></svg><span>${escapeHtml(deal.subtitle)}</span>`;
    }

    const desc = $('modalDesc');
    if (desc) desc.textContent = deal.description;

    const perks = $('modalPerks');
    if (perks) {
      perks.innerHTML = (deal.perks || []).map((perk) => `<li><svg class="ico" aria-hidden="true"><use href="#i-check"></use></svg>${escapeHtml(perk)}</li>`).join('');
    }

    const compare = [...(deal.compare || [])].sort((a, b) => a.price - b.price);
    const compareList = $('modalCompare');
    if (compareList) {
      compareList.innerHTML = compare.map((offer, index) => `
        <div class="compare-row${index === 0 ? ' is-best' : ''}">
          <span class="partner-mark" style="background:${palette[index % palette.length]}">${escapeHtml(initials(offer.partner))}</span>
          <span class="compare-info">
            <span class="compare-partner">${escapeHtml(offer.partner)}</span>
            <span class="compare-note">${escapeHtml(offer.note)}</span>
          </span>
          <span class="compare-price">${money(offer.price)}</span>
          <a class="compare-visit" href="${escapeHtml(datedPartnerUrl(offer.partner, deal, ctx))}" target="_blank" rel="noopener noreferrer" aria-label="See live prices and book with ${escapeHtml(offer.partner)} in a new tab">${deal.category === 'flights' || deal.category === 'stays' ? 'Book' : 'Visit'} <svg class="ico" aria-hidden="true"><use href="#i-arrow-up-right"></use></svg></a>
        </div>
      `).join('');
    }

    const price = $('modalPrice');
    if (price) price.textContent = money(deal.price);
    const unit = $('modalUnit');
    if (unit) unit.textContent = '/ ' + deal.unit;

    const saveLine = $('modalSaveLine');
    if (saveLine) {
      const saving = Math.max(0, (Number(deal.oldPrice) || 0) - Number(deal.price));
      saveLine.innerHTML = saving > 0
        ? `Typical price <s>${money(deal.oldPrice)}</s> · you save <strong>${money(saving)}</strong>`
        : 'One of the best sample prices we found for this trip.';
    }

    const bestLink = $('modalBestLink');
    if (bestLink) {
      const best = compare[0];
      bestLink.href = best ? datedPartnerUrl(best.partner, deal, ctx) : '#';
      bestLink.innerHTML = `Check live price & book with ${escapeHtml(best ? best.partner : 'partner')} <svg class="ico" aria-hidden="true"><use href="#i-arrow-up-right"></use></svg>`;
    }

    updateModalSaveState();

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    window.setTimeout(() => modalDialog.focus(), 30);
  }

  function closeModal() {
    if (!modal || !modal.classList.contains('is-open')) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    currentDeal = null;
    if (lastFocused && typeof lastFocused.focus === 'function') {
      window.setTimeout(() => lastFocused.focus(), 20);
    }
  }

  function trapFocus(event) {
    if (!modal || !modal.classList.contains('is-open')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal();
      return;
    }
    if (event.key !== 'Tab') return;

    const focusable = [...modalDialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter((element) => element.offsetParent !== null);
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  if (modal) {
    modal.addEventListener('click', (event) => {
      if (event.target.closest('[data-modal-close]')) closeModal();
    });
    modalSaveBtn?.addEventListener('click', () => {
      if (currentDeal) toggleSaved(currentDeal.id);
    });
    document.addEventListener('keydown', trapFocus);
    document.addEventListener('lifesave:saved-change', updateModalSaveState);
    modalClose?.addEventListener('click', closeModal);
  }

  /* ---------- Header, nav, announcement ---------- */
  const header = $('siteHeader');
  const navToggle = $('navToggle');
  const nav = $('primaryNav');
  const announcement = $('announcement');

  function closeNav() {
    if (!nav || !navToggle) return;
    nav.classList.remove('is-open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Open menu');
  }

  function toggleNav() {
    if (!nav || !navToggle) return;
    const willOpen = !nav.classList.contains('is-open');
    nav.classList.toggle('is-open', willOpen);
    navToggle.setAttribute('aria-expanded', String(willOpen));
    navToggle.setAttribute('aria-label', willOpen ? 'Close menu' : 'Open menu');
  }

  navToggle?.addEventListener('click', toggleNav);
  nav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeNav));
  document.addEventListener('click', (event) => {
    if (!nav || !nav.classList.contains('is-open')) return;
    if (!header?.contains(event.target)) closeNav();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeNav();
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1020) closeNav();
  });

  const toTopBtn = $('toTopBtn');
  toTopBtn?.addEventListener('click', () => {
    if (reducedMotion) {
      window.scrollTo(0, 0);
    } else {
      document.documentElement.scrollTo({ top: 0, behavior: 'smooth' });
      window.setTimeout(() => window.scrollTo(0, 0), 700);
    }
  });

  function handleHeaderScroll() {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 8);
    if (toTopBtn) toTopBtn.hidden = window.scrollY < 600;
  }

  window.addEventListener('scroll', handleHeaderScroll, { passive: true });
  handleHeaderScroll();

  let announcementDismissed = false;
  try {
    announcementDismissed = window.sessionStorage.getItem('lifesave_announcement_dismissed') === '1';
  } catch (error) {
    announcementDismissed = false;
  }
  if (announcementDismissed && announcement) announcement.hidden = true;
  $('announcementClose')?.addEventListener('click', () => {
    if (announcement) announcement.hidden = true;
    try {
      window.sessionStorage.setItem('lifesave_announcement_dismissed', '1');
    } catch (error) {
      /* Ignore storage restrictions. */
    }
  });

  const year = $('year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Newsletter ---------- */
  const alertsForm = $('alertsForm');
  const alertsEmail = $('alertsEmail');
  const alertsError = $('alertsError');
  const alertsSuccess = $('alertsSuccess');
  const alertsSuccessText = $('alertsSuccessText');
  const emailWrap = document.querySelector('.email-wrap');

  const storedEmail = safeRead(EMAIL_KEY, '');
  if (storedEmail && alertsEmail) alertsEmail.value = storedEmail;

  function clearEmailError() {
    if (!alertsError || !alertsEmail) return;
    alertsError.hidden = true;
    alertsError.textContent = '';
    alertsEmail.removeAttribute('aria-invalid');
    emailWrap?.classList.remove('is-invalid');
  }

  alertsEmail?.addEventListener('input', clearEmailError);

  alertsForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!alertsEmail) return;
    const email = alertsEmail.value.trim();
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

    if (!valid) {
      if (alertsError) {
        alertsError.textContent = 'Please enter a valid email address, like you@example.com.';
        alertsError.hidden = false;
      }
      alertsEmail.setAttribute('aria-invalid', 'true');
      emailWrap?.classList.add('is-invalid');
      alertsEmail.focus();
      return;
    }

    clearEmailError();
    safeWrite(EMAIL_KEY, email);
    if (alertsForm) alertsForm.hidden = true;
    if (alertsSuccess) alertsSuccess.hidden = false;
    if (alertsSuccessText) alertsSuccessText.textContent = `Saved on this device for ${email} — we'll be first in line when email sending launches. No spam until then.`;
    showToast('Deal alerts saved on this device.');
  });

  /* ---------- Public API ---------- */
  window.LifeSaveUI = {
    showToast,
    openDeal,
    closeModal,
    isSaved,
    toggleSaved,
    updateSavedCount,
    getSavedCount: () => saved.size,
    reducedMotion
  };

  updateSavedCount();

  /* ---------- Deep link: ?q= pre-fills the stays search ---------- */
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    if (q) {
      const dest = document.getElementById('stayDestination');
      if (dest) dest.value = q;
      window.setTimeout(() => {
        document.getElementById('tab-stays')?.click();
        document.getElementById('searchForm')?.requestSubmit();
      }, 350);
    }
  } catch (error) { /* ignore malformed query strings */ }
})();
