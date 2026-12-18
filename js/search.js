/* ==========================================================================
   Life$ave — search panel
   Tabs, flight routing, date defaults, search submission and quick chips.
   ========================================================================== */
(function () {
  'use strict';

  const data = window.LIFESAVE_DATA;
  if (!data) return;

  const $ = (id) => document.getElementById(id);
  const UI = window.LifeSaveUI || null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const normalize = (value) => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  const els = {
    form: $('searchForm'),
    submitLabel: $('searchSubmitLabel'),
    tabs: [...document.querySelectorAll('.search-tab[data-tab]')],
    stayDestination: $('stayDestination'),
    stayCheckin: $('stayCheckin'),
    stayCheckout: $('stayCheckout'),
    stayGuests: $('stayGuests'),
    stayType: $('stayType'),
    stayCity: $('stayCity'),
    flightFrom: $('flightFrom'),
    flightTo: $('flightTo'),
    flightDepart: $('flightDepart'),
    flightReturn: $('flightReturn'),
    flightTravelers: $('flightTravelers'),
    flightTrip: $('flightTrip'),
    flightCabin: $('flightCabin'),
    heroRideCity: $('heroRideCity'),
    heroRideDistance: $('heroRideDistance'),
    heroRidePassengers: $('heroRidePassengers'),
    carDestination: $('carDestination'),
    carPickup: $('carPickup'),
    carReturn: $('carReturn'),
    carType: $('carType')
  };

  let activeTab = 'stays';

  /* ---------- Flights: worldwide planner (js/world.js) ---------- */
  function initFlights() {
    /* Airport autocomplete is populated by js/world.js into #airportList.
       Hero inputs are free text matched against the 946-airport directory. */
  }

  /* ---------- Dates ---------- */
  const pad = (value) => String(value).padStart(2, '0');
  const today = new Date();
  today.setHours(12, 0, 0, 0);

  function isoDate(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function plusDays(days) {
    const date = new Date(today);
    date.setDate(date.getDate() + days);
    return isoDate(date);
  }

  function plusFrom(value, days) {
    const date = new Date(`${value}T12:00:00`);
    if (Number.isNaN(date.getTime())) return value;
    date.setDate(date.getDate() + days);
    return isoDate(date);
  }

  function setDate(input, value, min) {
    if (!input) return;
    input.min = min;
    input.value = value;
  }

  function linkDates(start, end) {
    if (!start || !end) return;
    const update = () => {
      if (!start.value) return;
      const min = plusFrom(start.value, 1);
      end.min = min;
      if (!end.value || end.value < min) end.value = min;
    };
    start.addEventListener('change', update);
    update();
  }

  function datesValid(start, end, message) {
    if (!start || !end) return true;
    if (start.value && end.value && end.value <= start.value) {
      if (UI) UI.showToast(message);
      end.focus();
      return false;
    }
    return true;
  }

  function initDates() {
    setDate(els.stayCheckin, plusDays(21), plusDays(0));
    setDate(els.stayCheckout, plusDays(26), plusDays(1));
    linkDates(els.stayCheckin, els.stayCheckout);

    setDate(els.flightDepart, plusDays(30), plusDays(0));
    setDate(els.flightReturn, plusDays(37), plusDays(1));
    linkDates(els.flightDepart, els.flightReturn);

    setDate(els.carPickup, plusDays(21), plusDays(0));
    setDate(els.carReturn, plusDays(24), plusDays(1));
    linkDates(els.carPickup, els.carReturn);
  }

  /* ---------- Tabs ---------- */
  const submitLabels = {
    stays: 'Search stays',
    flights: 'Search flights',
    rides: 'Compare rides',
    cars: 'Find cars'
  };

  function setTab(tab) {
    if (!els.tabs.some((button) => button.dataset.tab === tab)) tab = 'stays';
    activeTab = tab;

    els.tabs.forEach((button) => {
      const active = button.dataset.tab === tab;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });

    document.querySelectorAll('.search-panel-view[data-panel]').forEach((panel) => {
      const active = panel.dataset.panel === tab;
      panel.hidden = !active;
      panel.classList.toggle('is-active', active);
    });

    if (els.submitLabel) {
      els.submitLabel.textContent = submitLabels[tab] || 'Search';
    }
  }

  function initTabs() {
    els.tabs.forEach((button) => {
      button.addEventListener('click', () => setTab(button.dataset.tab));
    });

    els.tabs.forEach((button, index) => {
      button.addEventListener('keydown', (event) => {
        let nextIndex = null;
        if (event.key === 'ArrowRight') nextIndex = (index + 1) % els.tabs.length;
        else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + els.tabs.length) % els.tabs.length;
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = els.tabs.length - 1;
        if (nextIndex === null) return;

        event.preventDefault();
        const next = els.tabs[nextIndex];
        setTab(next.dataset.tab);
        next.focus();
      });
    });
  }

  /* ---------- Search submissions ---------- */
  function scrollTo(id) {
    const target = $(id);
    if (target) target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  }

  function submitStays() {
    if (!datesValid(els.stayCheckin, els.stayCheckout, 'Check-out needs to be after check-in.')) return;

    const typed = els.stayDestination ? els.stayDestination.value.trim() : '';
    const city = typed.split(',')[0].trim();
    const kind = els.stayType ? els.stayType.value : 'all';
    const word = kind === 'hotel' ? 'hotels' : kind === 'airbnb' ? 'Airbnbs' : 'stays';
    const label = city ? `${city} ${word}` : `All ${word}`;

    if (city) {
      const match = Object.keys(data.stayCompare).find((key) => normalize(key) === normalize(city));
      if (match && els.stayCity) els.stayCity.value = match;
    }

    const curatedCities = new Set([
      ...Object.keys(data.stayCompare),
      ...data.stays.map((stay) => stay.city)
    ]);
    const known = curatedCities.has(city) ||
      [...curatedCities].some((knownCity) => normalize(knownCity) === normalize(city));

    if (city && !known) {
      if (UI) UI.showToast(`Opening live stays for ${city} on Booking.com — we only have collected ranges for ${[...curatedCities].join(', ')} so far.`);
      window.open(`https://www.booking.com/searchresults.html?ss=${encodeURIComponent(city)}`, '_blank', 'noopener');
      return;
    }

    window.LifeSaveLastStaySearch = {
      city,
      checkin: els.stayCheckin ? els.stayCheckin.value : '',
      checkout: els.stayCheckout ? els.stayCheckout.value : '',
      guests: els.stayGuests ? Number(els.stayGuests.value) : 2
    };
    window.LifeSaveDeals?.applySearch({ category: 'stays', city, stayKind: kind, label, checkin: window.LifeSaveLastStaySearch.checkin, checkout: window.LifeSaveLastStaySearch.checkout, guests: window.LifeSaveLastStaySearch.guests });
  }

  function submitFlights() {
    const tripType = els.flightTrip ? els.flightTrip.value : 'roundtrip';
    if (tripType === 'roundtrip' && !datesValid(els.flightDepart, els.flightReturn, 'Return date needs to be after departure.')) return;

    const fromText = els.flightFrom ? els.flightFrom.value : '';
    const toText = els.flightTo ? els.flightTo.value : '';
    const cabin = els.flightCabin ? els.flightCabin.value : 'economy';
    const travelers = els.flightTravelers ? Number(els.flightTravelers.value) : 1;
    const depart = els.flightDepart ? els.flightDepart.value : '';
    const ret = tripType === 'roundtrip' ? (els.flightReturn ? els.flightReturn.value : '') : '';

    window.LifeSaveLastFlightSearch = { from: fromText, to: toText, cabin, tripType, travelers, depart, return: ret };

    if (window.LifeSaveWorld) {
      window.LifeSaveWorld.planFlight({ from: fromText, to: toText, cabin, tripType, travelers, depart, return: ret });
    } else if (UI) {
      UI.showToast('World flight planner is still loading — try again in a second.');
    }
  }

  function syncFlightTrip() {
    const oneway = els.flightTrip && els.flightTrip.value === 'oneway';
    if (els.flightReturn) els.flightReturn.disabled = !!oneway;
  }

  function submitCars() {
    if (!datesValid(els.carPickup, els.carReturn, 'Drop-off needs to be after pick-up.')) return;

    const city = els.carDestination ? els.carDestination.value : 'Lisbon';
    const carType = els.carType ? els.carType.value : 'all';
    const typeLabels = {
      all: 'car rentals',
      compact: 'compact car rentals',
      suv: 'SUV & van rentals',
      electric: 'electric car rentals'
    };

    const carCities = new Set(data.cars.map((car) => car.city));
    if (!carCities.has(city)) {
      if (UI) UI.showToast(`Opening live car rental search for ${city} on Discover Cars.`);
      window.open('https://www.discovercars.com/', '_blank', 'noopener');
      return;
    }

    window.LifeSaveDeals?.applySearch({
      category: 'cars',
      city,
      carType,
      label: `${city} ${typeLabels[carType] || 'car rentals'}`,
      checkin: els.carPickup ? els.carPickup.value : '',
      checkout: els.carReturn ? els.carReturn.value : ''
    });
  }

  function submitRides() {
    const city = els.heroRideCity ? els.heroRideCity.value : 'New York';
    const distance = els.heroRideDistance ? Number(els.heroRideDistance.value) : 22;
    const passengers = els.heroRidePassengers ? Number(els.heroRidePassengers.value) : 2;

    window.LifeSaveCompare?.setRide({ city, distance, passengers });
    if (UI) UI.showToast(`Ride estimates updated for ${city}.`);
    scrollTo('compare-rides');
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (activeTab === 'stays') submitStays();
    else if (activeTab === 'flights') submitFlights();
    else if (activeTab === 'rides') submitRides();
    else submitCars();
  }

  /* ---------- Quick chips ---------- */
  function handleQuick(key) {
    if (key === 'flight-nyc-bali') {
      setTab('flights');
      if (els.flightFrom) els.flightFrom.value = 'New York (JFK) — United States';
      if (els.flightTo) els.flightTo.value = 'Denpasar-Bali Island (DPS) — Indonesia';
      submitFlights();
      return;
    }

    if (key === 'stay-lisbon') {
      setTab('stays');
      if (els.stayDestination) els.stayDestination.value = 'Lisbon';
      if (els.stayType) els.stayType.value = 'all';
      submitStays();
      return;
    }

    if (key === 'ride-estimator') {
      setTab('rides');
      submitRides();
      return;
    }

    if (key === 'car-lisbon') {
      setTab('cars');
      if (els.carDestination) els.carDestination.value = 'Lisbon';
      if (els.carType) els.carType.value = 'all';
      submitCars();
    }
  }

  function initQuickChips() {
    document.querySelectorAll('.quick-chip[data-quick]').forEach((button) => {
      button.addEventListener('click', () => handleQuick(button.dataset.quick));
    });
  }

  /* ---------- Public helpers for other sections ---------- */
  function prepareStay(city) {
    if (els.stayDestination && city) els.stayDestination.value = city;
    setTab('stays');
  }

  window.LifeSaveSearch = { setTab, prepareStay };

  /* ---------- Init ---------- */
  initFlights();
  initDates();
  initTabs();
  initQuickChips();
  syncFlightTrip();
  els.flightTrip?.addEventListener('change', syncFlightTrip);
  setTab('stays');

  if (els.form) els.form.addEventListener('submit', handleSubmit);
})();
