/* ==========================================================================
   Life$ave — interactive comparison tools
   Ride-o-meter (Uber vs taxi vs rental) + hotel vs Airbnb showdown
   ========================================================================== */
(function () {
  'use strict';

  const data = window.LIFESAVE_DATA;
  if (!data) return;

  const $ = (id) => document.getElementById(id);
  const money = (value) => '$' + Math.round(value).toLocaleString('en-US');

  function setRangeFill(input) {
    if (!input) return;
    const min = Number(input.min) || 0;
    const max = Number(input.max) || 100;
    const value = Number(input.value) || 0;
    const pct = max === min ? 0 : ((value - min) / (max - min)) * 100;
    input.style.setProperty('--pct', pct.toFixed(2) + '%');
  }

  function plural(count, singular, pluralWord) {
    return count === 1 ? singular : (pluralWord || singular + 's');
  }

  /* ========================================================================
     Ride-o-meter
     ======================================================================== */
  const ride = {
    state: { city: 'New York', distance: 22, passengers: 2 },
    els: {}
  };

  function initRide() {
    ride.els = {
      city: $('rideCity'),
      passengers: $('ridePassengers'),
      distance: $('rideDistance'),
      distanceOut: $('rideDistanceOut'),
      heroCity: $('heroRideCity'),
      heroPassengers: $('heroRidePassengers'),
      heroDistance: $('heroRideDistance'),
      heroDistanceOut: $('heroRideDistanceOut'),
      routeTitle: $('rideRouteTitle'),
      cityBadge: $('rideCityBadge'),
      options: $('rideOptions'),
      summary: $('rideSummary')
    };

    if (!ride.els.city || !ride.els.options) return;

    ride.els.city.addEventListener('change', () => {
      const city = ride.els.city.value;
      if (!data.rideCities[city]) return;
      ride.state.city = city;
      ride.state.distance = data.rideCities[city].defaultDistance;
      syncRideControls();
      renderRide();
    });

    ride.els.heroCity?.addEventListener('change', () => {
      const city = ride.els.heroCity.value;
      if (!data.rideCities[city]) return;
      ride.state.city = city;
      ride.state.distance = data.rideCities[city].defaultDistance;
      syncRideControls();
      renderRide();
    });

    ride.els.passengers.addEventListener('change', () => {
      ride.state.passengers = Number(ride.els.passengers.value) || 2;
      syncRideControls();
      renderRide();
    });

    ride.els.heroPassengers?.addEventListener('change', () => {
      ride.state.passengers = Number(ride.els.heroPassengers.value) || 2;
      syncRideControls();
      renderRide();
    });

    ride.els.distance.addEventListener('input', () => {
      ride.state.distance = Number(ride.els.distance.value) || 22;
      syncRideControls('distance');
      renderRide();
    });

    ride.els.heroDistance?.addEventListener('input', () => {
      ride.state.distance = Number(ride.els.heroDistance.value) || 22;
      syncRideControls('heroDistance');
      renderRide();
    });

    syncRideControls();
    renderRide();
  }

  function syncRideControls(source) {
    const { city, passengers, distance } = ride.state;
    const els = ride.els;

    if (els.city) els.city.value = city;
    if (els.heroCity) els.heroCity.value = city;
    if (els.passengers) els.passengers.value = String(passengers);
    if (els.heroPassengers) els.heroPassengers.value = String(passengers);
    if (els.distance && source !== 'distance') els.distance.value = String(distance);
    if (els.heroDistance && source !== 'heroDistance') els.heroDistance.value = String(distance);
    if (els.distanceOut) els.distanceOut.textContent = distance + ' km';
    if (els.heroDistanceOut) els.heroDistanceOut.textContent = distance + ' km';

    setRangeFill(els.distance);
    setRangeFill(els.heroDistance);
  }

  function renderRide() {
    const els = ride.els;
    const city = data.rideCities[ride.state.city];
    if (!city || !els.options) return;

    const distance = ride.state.distance;
    const passengers = ride.state.passengers;
    const minutes = Math.max(5, Math.round((distance / city.speedKmh) * 60));
    const taxisNeeded = Math.ceil(passengers / 4);

    const uberBase = city.uberBase + distance * city.uberPerKm + minutes * city.uberPerMin;
    const options = [];

    if (passengers <= 4) {
      options.push({
        id: 'uberx',
        name: 'UberX',
        detail: `Rideshare · up to 4 · ~${minutes} min`,
        price: Math.round(uberBase),
        icon: 'i-ride'
      });
      options.push({
        id: 'comfort',
        name: 'Uber Comfort',
        detail: `Extra legroom · up to 4 · ~${minutes} min`,
        price: Math.round(uberBase * 1.35),
        icon: 'i-sparkle'
      });
    } else {
      options.push({
        id: 'uberxl',
        name: 'UberXL',
        detail: `Rideshare · up to 6 · ~${minutes} min`,
        price: Math.round(uberBase * 1.7),
        icon: 'i-ride'
      });
    }

    const taxiPrice = (city.taxiBase + distance * city.taxiPerKm + minutes * city.taxiPerMin) * taxisNeeded;
    options.push({
      id: 'taxi',
      name: city.taxiName,
      detail: `Metered taxi · ${taxisNeeded} ${plural(taxisNeeded, 'taxi', 'taxis')} · ~${minutes} min`,
      price: Math.round(taxiPrice),
      icon: 'i-taxi'
    });

    const fuel = distance * city.fuelPerKm;
    options.push({
      id: 'rental',
      name: 'Rental car',
      detail: `1-day total + ~${money(fuel)} fuel · parking extra`,
      price: Math.round(city.rentalDay + fuel),
      icon: 'i-key'
    });

    options.sort((a, b) => a.price - b.price);
    const maxPrice = Math.max(...options.map((option) => option.price));
    const best = options[0];
    const taxi = options.find((option) => option.id === 'taxi');

    options.forEach((option, index) => {
      option.isBest = index === 0;
    });

    els.options.innerHTML = options.map((option) => `
      <div class="ride-option${option.isBest ? ' is-best' : ''}">
        <div class="ride-icon"><svg class="ico" aria-hidden="true"><use href="#${option.icon}"></use></svg></div>
        <div class="ride-info">
          <div class="ride-line">
            <strong>${option.name}</strong>
            ${option.isBest ? '<span class="best-pill">Best value</span>' : ''}
          </div>
          <span class="ride-detail">${option.detail}</span>
          <div class="ride-bar" aria-hidden="true"><span style="width:${Math.max(16, Math.round((option.price / maxPrice) * 100))}%"></span></div>
        </div>
        <div class="ride-price"><strong>${money(option.price)}</strong><span>${option.id === 'rental' ? '1 day' : 'est.'}</span></div>
      </div>
    `).join('');

    if (els.routeTitle) els.routeTitle.textContent = `${ride.state.city} · ${distance} km trip`;
    if (els.cityBadge) els.cityBadge.textContent = ride.state.city;

    const saving = taxi ? taxi.price - best.price : 0;
    let message;

    if (best.id === 'taxi') {
      message = `The ${city.taxiName.toLowerCase()} is the cheapest estimate for this trip at about <strong>${money(best.price)}</strong>.`;
    } else if (best.id === 'rental') {
      message = `A rental car is the cheapest option at about <strong>${money(best.price)}</strong> for the day${saving > 0 ? ` — roughly ${money(saving)} less than a ${city.taxiName.toLowerCase()}` : ''}. Best if you have more than one stop.`;
    } else {
      message = `<strong>${best.name}</strong> is your best bet at about <strong>${money(best.price)}</strong>${saving > 0 ? ` — roughly ${money(saving)} less than a ${city.taxiName.toLowerCase()}` : ''}.`;
    }

    if (els.summary) {
      els.summary.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#i-sparkle"></use></svg><p>${message}</p>`;
    }
  }

  /* ========================================================================
     Stay showdown
     ======================================================================== */
  const stay = {
    state: { city: 'Lisbon', nights: 5, guests: 2 },
    els: {}
  };

  function initStay() {
    stay.els = {
      city: $('stayCity'),
      nights: $('stayNights'),
      nightsOut: $('stayNightsOut'),
      guests: $('stayGuestsCompare'),
      verdict: $('stayVerdict'),
      grid: $('showdownGrid'),
      explore: $('showdownExplore')
    };

    if (!stay.els.city || !stay.els.grid) return;

    stay.els.city.addEventListener('change', () => {
      if (!data.stayCompare[stay.els.city.value]) return;
      stay.state.city = stay.els.city.value;
      renderStay();
    });

    stay.els.nights.addEventListener('input', () => {
      stay.state.nights = Number(stay.els.nights.value) || 5;
      setRangeFill(stay.els.nights);
      renderStay();
    });

    stay.els.guests.addEventListener('change', () => {
      stay.state.guests = Number(stay.els.guests.value) || 2;
      renderStay();
    });

    setRangeFill(stay.els.nights);
    renderStay();
  }

  function renderStay() {
    const els = stay.els;
    const city = data.stayCompare[stay.state.city];
    if (!city || !els.grid) return;

    const { nights, guests } = stay.state;
    const rooms = Math.ceil(guests / 2);
    const homes = Math.ceil(guests / 4);
    const hotelTotal = city.hotel.nightly * nights * rooms;
    const airbnbTotal = (city.airbnb.nightly * nights + city.airbnb.cleaning) * homes;
    const winner = airbnbTotal < hotelTotal ? 'airbnb' : hotelTotal < airbnbTotal ? 'hotel' : 'tie';
    const saving = Math.abs(hotelTotal - airbnbTotal);
    const nightsLabel = `${nights} ${plural(nights, 'night')}`;
    const guestsLabel = `${guests} ${plural(guests, 'guest')}`;

    if (els.nightsOut) els.nightsOut.textContent = nightsLabel;

    if (els.verdict) {
      els.verdict.className = 'showdown-verdict' + (winner === 'hotel' ? ' is-hotel' : winner === 'tie' ? ' is-tie' : '');
      if (winner === 'tie') {
        els.verdict.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#i-sparkle"></use></svg><span>It’s a dead heat — both come to <strong>${money(hotelTotal)}</strong> for ${nightsLabel}.</span>`;
      } else {
        const winningLabel = winner === 'hotel' ? 'Hotel' : 'Airbnb';
        els.verdict.innerHTML = `<svg class="ico" aria-hidden="true"><use href="#i-trophy"></use></svg><span><strong>${winningLabel} wins this round.</strong> You’d save ${money(saving)} over ${nightsLabel}.</span>`;
      }
    }

    const hotelPerks = city.hotel.perks.map((perk) => `<li><svg class="ico" aria-hidden="true"><use href="#i-check"></use></svg>${perk}</li>`).join('');
    const airbnbPerks = city.airbnb.perks.map((perk) => `<li><svg class="ico" aria-hidden="true"><use href="#i-check"></use></svg>${perk}</li>`).join('');
    const hotelRoomsLine = `${money(city.hotel.nightly)} × ${nightsLabel}${rooms > 1 ? ` × ${rooms} rooms` : ''}`;
    const airbnbNightsLine = `${money(city.airbnb.nightly)} × ${nightsLabel}${homes > 1 ? ` × ${homes} homes` : ''}`;
    const cleaningLine = `${money(city.airbnb.cleaning)}${homes > 1 ? ` × ${homes} homes` : ''}`;

    els.grid.innerHTML = `
      <article class="show-card${winner === 'hotel' ? ' is-winner is-hotel' : ''}">
        <div class="show-head">
          <span class="show-type"><svg class="ico" aria-hidden="true"><use href="#i-hotel"></use></svg>Hotel</span>
          ${winner === 'hotel' ? '<span class="winner-badge"><svg class="ico" aria-hidden="true"><use href="#i-trophy"></use></svg>Best value</span>' : ''}
        </div>
        <h3>${city.hotel.name}</h3>
        <div class="show-rating">
          <svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg>${city.hotel.rating.toFixed(1)}
          <span>· ${city.hotel.reviews} provider reviews</span>
        </div>
        <div class="show-price"><strong>${money(city.hotel.nightly)}</strong><span>/ night per room</span></div>
        <ul class="show-lines">
          <li><span>${hotelRoomsLine}</span><span>${money(hotelTotal)}</span></li>
          <li><span>Taxes &amp; fees</span><span>Included</span></li>
          <li class="total"><span>Total for ${guestsLabel}</span><span>${money(hotelTotal)}</span></li>
        </ul>
        <ul class="show-perks">${hotelPerks}</ul>
      </article>

      <article class="show-card${winner === 'airbnb' ? ' is-winner' : ''}">
        <div class="show-head">
          <span class="show-type"><svg class="ico" aria-hidden="true"><use href="#i-home"></use></svg>Airbnb</span>
          ${winner === 'airbnb' ? '<span class="winner-badge"><svg class="ico" aria-hidden="true"><use href="#i-trophy"></use></svg>Best value</span>' : ''}
        </div>
        <h3>${city.airbnb.name}</h3>
        <div class="show-rating">
          <svg class="ico" aria-hidden="true"><use href="#i-star"></use></svg>${city.airbnb.rating.toFixed(1)}
          <span>· ${city.airbnb.reviews} provider reviews</span>
        </div>
        <div class="show-price"><strong>${money(city.airbnb.nightly)}</strong><span>/ night before fees</span></div>
        <ul class="show-lines">
          <li><span>${airbnbNightsLine}</span><span>${money(city.airbnb.nightly * nights * homes)}</span></li>
          <li><span>Cleaning fee${homes > 1 ? ` × ${homes}` : ''}</span><span>${cleaningLine}</span></li>
          <li><span>Taxes &amp; fees</span><span>Included</span></li>
          <li class="total"><span>Total for ${guestsLabel}</span><span>${money(airbnbTotal)}</span></li>
        </ul>
        <ul class="show-perks">${airbnbPerks}</ul>
      </article>
    `;

    if (els.explore) {
      els.explore.innerHTML = `Explore ${stay.state.city} stays <svg class="ico" aria-hidden="true"><use href="#i-arrow-right"></use></svg>`;
    }
  }

  /* Public API used by app.js when the hero "Rides" search is submitted. */
  window.LifeSaveCompare = {
    setRide(options = {}) {
      if (options.city && data.rideCities[options.city]) {
        ride.state.city = options.city;
        if (options.distance == null) {
          ride.state.distance = data.rideCities[options.city].defaultDistance;
        }
      }
      if (options.distance != null) {
        const next = Math.min(60, Math.max(3, Number(options.distance)));
        if (!Number.isNaN(next)) ride.state.distance = next;
      }
      if (options.passengers != null) {
        const next = Math.min(6, Math.max(1, Number(options.passengers)));
        if (!Number.isNaN(next)) ride.state.passengers = next;
      }
      syncRideControls();
      renderRide();
    }
  };

  initRide();
  initStay();
})();
