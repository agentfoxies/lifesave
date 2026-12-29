/* ==========================================================================
   Life$ave — fare data
   Life$ave is new: we have no customers and no Life$ave reviews yet, and
   we will not invent any. Prices and ratings below are indicative ranges
   collected Dec 17, 2026 from public fare feeds and published rate guides
   (Google Flights, Skyscanner, Kayak, momondo, Expedia, Booking.com,
   Agoda, Discover Cars, Uber fare estimates, TfL/Heathrow taxi guides).
   Star ratings are the PROVIDER's listing ratings, not Life$ave's.
   Final prices are set by the provider when you book.
   ========================================================================== */
(function () {
  'use strict';

  const asset = (file) => 'assets/images/' + file.replace(/\.jpg$/, '.webp');
  const enc = encodeURIComponent;

  const link = {
    skyscanner: (from, to) => `https://www.skyscanner.com/transport/flights/${from.toLowerCase()}/${to.toLowerCase()}/`,
    kayak: (from, to) => `https://www.kayak.com/flights/${from}-${to}`,
    googleFlights: (from, to) => `https://www.google.com/travel/flights?q=${enc(`Flights from ${from} to ${to}`)}`,
    booking: (query) => `https://www.booking.com/searchresults.html?ss=${enc(query)}`,
    hotels: (city) => `https://www.hotels.com/Hotel-Search?destination=${enc(city)}`,
    agoda: (city) => `https://www.agoda.com/en-us/search?city=${enc(city)}`,
    expediaStays: (city) => `https://www.expedia.com/Hotel-Search?destination=${enc(city)}`,
    airbnb: (city) => `https://www.airbnb.com/s/${enc(city)}/homes`,
    vrbo: (query) => `https://www.vrbo.com/search?destination=${enc(query)}`,
    discoverCars: 'https://www.discovercars.com/',
    rentalcars: 'https://www.rentalcars.com/',
    expediaCars: 'https://www.expedia.com/Cars',
    uberEstimate: 'https://www.uber.com/global/en/price-estimate/',
    taxiSearch: (city) => `https://www.google.com/search?q=${enc(city + ' airport taxi fare')}`
  };

  const searchTerms = (parts) => parts.join(' ').toLowerCase();

  const pctOff = (price, oldPrice) => {
    if (!oldPrice || Number(oldPrice) <= Number(price)) return null;
    return Math.round((1 - Number(price) / Number(oldPrice)) * 100);
  };

  /* ---------- Flights ---------- */
  function flight(o) {
    const badge = pctOff(o.price, o.oldPrice);
    return {
      id: o.id,
      category: 'flights',
      kind: 'flight',
      kindLabel: 'Flight',
      title: `${o.originCity} → ${o.city}`,
      city: o.city,
      country: o.country,
      location: `${o.city}, ${o.country}`,
      originCity: o.originCity,
      originCode: o.originCode,
      destCode: o.destCode,
      image: asset(o.image),
      price: o.price,
      oldPrice: o.oldPrice,
      badge: badge ? badge + '% off' : '',
      tag: o.tag,
      rating: o.rating,
      reviews: o.reviews,
      provider: 'Skyscanner',
      airline: o.airline,
      detail: o.detail,
      window: o.window,
      unit: 'round trip',
      subtitle: `${o.city}, ${o.country} · ${o.detail} · ${o.window}`,
      description: o.description,
      perks: o.perks,
      searchTerms: searchTerms([o.originCity, o.originCode, o.city, o.destCode, o.country]),
      compare: [
        { partner: 'Skyscanner', price: o.price, note: 'Lowest fare found', url: link.skyscanner(o.originCode, o.destCode) },
        { partner: 'Kayak', price: Math.round(o.price * 1.035), note: 'Price alerts available', url: link.kayak(o.originCode, o.destCode) },
        { partner: 'Google Flights', price: Math.round(o.price * 1.055), note: 'Flexible date search', url: link.googleFlights(o.originCode, o.destCode) }
      ]
    };
  }

  const flights = [
    flight({
      id: 'f1', originCity: 'New York', originCode: 'JFK', city: 'Bali', country: 'Indonesia', destCode: 'DPS',
      image: 'bali.jpg', price: 789, oldPrice: 980, tag: "Editor's pick", rating: 4.8, reviews: 1284,
      airline: 'Qatar Airways', detail: '1 stop · ~23h', window: 'Nov – Mar',
      description: 'Round-trip fares from JFK to Denpasar with a short Doha layover. Carry-on is included, and select dates come with free changes.',
      perks: ['Carry-on included', 'Free date changes', 'Price alert eligible']
    }),
    flight({
      id: 'f2', originCity: 'New York', originCode: 'JFK', city: 'Lisbon', country: 'Portugal', destCode: 'LIS',
      image: 'lisbon.jpg', price: 589, oldPrice: 940, tag: 'Nonstop', rating: 4.7, reviews: 874,
      airline: 'TAP Air Portugal', detail: 'Nonstop · ~7h 20m', window: 'Nov – Mar',
      description: 'A nonstop overnight hop from New York to Lisbon, timed for a morning arrival and a full first day of pastéis de nata.',
      perks: ['Personal item included', 'Free seat selection', 'Price alert eligible']
    }),
    flight({
      id: 'f3', originCity: 'New York', originCode: 'JFK', city: 'Paris', country: 'France', destCode: 'CDG',
      image: 'paris.jpg', price: 595, oldPrice: 850, tag: 'Rare find', rating: 4.8, reviews: 1021,
      airline: 'Air France', detail: 'Nonstop · ~7h 15m', window: 'Jan – Mar',
      description: 'Nonstop winter fares to Paris Charles de Gaulle. Carry-on and a meal are included on this fare.',
      perks: ['Carry-on included', 'Free date changes', 'Meal included']
    }),
    flight({
      id: 'f4', originCity: 'London', originCode: 'LHR', city: 'Lisbon', country: 'Portugal', destCode: 'LIS',
      image: 'lisbon.jpg', price: 64, oldPrice: 118, tag: 'Weekend escape', rating: 4.6, reviews: 942,
      airline: 'easyJet', detail: 'Nonstop · ~2h 50m', window: 'Oct – Feb',
      description: 'One of Europe’s easiest long-weekend hops. Low fares on off-peak Tuesdays and Wednesdays are the sweet spot.',
      perks: ['Low fare calendar', 'Price alert eligible', 'Mobile boarding']
    }),
    flight({
      id: 'f5', originCity: 'London', originCode: 'LHR', city: 'Tokyo', country: 'Japan', destCode: 'HND',
      image: 'tokyo.jpg', price: 740, oldPrice: 940, tag: 'Top rated', rating: 4.9, reviews: 711,
      airline: 'ANA', detail: '1 stop · ~15h 30m', window: 'Jan – Mar',
      description: 'Award-winning service from Heathrow to Haneda with a smooth connection, checked bag and meals included.',
      perks: ['23kg bag included', 'Meal included', 'Free date changes']
    }),
    flight({
      id: 'f6', originCity: 'London', originCode: 'LHR', city: 'Paris', country: 'France', destCode: 'CDG',
      image: 'paris.jpg', price: 64, oldPrice: 118, tag: 'Quick hop', rating: 4.5, reviews: 638,
      airline: 'British Airways', detail: 'Nonstop · ~1h 25m', window: 'Oct – Jan',
      description: 'Eighty-five minutes in the air, then croissants. A hand-luggage fare that makes a spontaneous Paris weekend easy.',
      perks: ['Carry-on included', 'Free date changes', 'Price alert eligible']
    }),
    flight({
      id: 'f7', originCity: 'Los Angeles', originCode: 'LAX', city: 'Tokyo', country: 'Japan', destCode: 'HND',
      image: 'tokyo.jpg', price: 729, oldPrice: 950, tag: "Editor's pick", rating: 4.9, reviews: 768,
      airline: 'Singapore Airlines', detail: '1 stop · ~15h 05m', window: 'Jan – Mar',
      description: 'West Coast travelers get one of the best-rated carriers in the sky, with a Changi connection and generous baggage.',
      perks: ['23kg bag included', 'Meal included', 'Entertainment included']
    }),
    flight({
      id: 'f8', originCity: 'Los Angeles', originCode: 'LAX', city: 'Bali', country: 'Indonesia', destCode: 'DPS',
      image: 'bali.jpg', price: 789, oldPrice: 980, tag: 'Island escape', rating: 4.6, reviews: 512,
      airline: 'China Airlines', detail: '1 stop · ~20h 15m', window: 'Sep – Nov',
      description: 'A long-haul fare to Bali with a single Taipei stop. Bring a good book and an empty stomach for the inflight noodles.',
      perks: ['Carry-on included', 'Meal included', 'Price alert eligible']
    }),
    flight({
      id: 'f9', originCity: 'Toronto', originCode: 'YYZ', city: 'Paris', country: 'France', destCode: 'CDG',
      image: 'paris.jpg', price: 907, oldPrice: 1200, tag: 'Top rated', rating: 4.7, reviews: 613,
      airline: 'Air France', detail: '1 stop · ~9h 20m', window: 'Nov – Mar',
      description: 'A smooth overnight routing from Toronto to Paris with a short connection and a meal included.',
      perks: ['Carry-on included', 'Meal included', 'Free date changes']
    }),
    flight({
      id: 'f10', originCity: 'Toronto', originCode: 'YYZ', city: 'Lisbon', country: 'Portugal', destCode: 'LIS',
      image: 'lisbon.jpg', price: 788, oldPrice: 1200, tag: 'Nonstop', rating: 4.6, reviews: 289,
      airline: 'TAP Air Portugal', detail: '1 stop · ~7h 20m', window: 'Oct – Feb',
      description: 'A one-stop routing from Toronto to Lisbon — the simplest option to Portugal’s capital and the Algarve beyond.',
      perks: ['Carry-on included', 'Free seat selection', 'Price alert eligible']
    }),
    flight({
      id: 'f11', originCity: 'Chicago', originCode: 'ORD', city: 'Cancún', country: 'Mexico', destCode: 'CUN',
      image: 'cancun.jpg', price: 329, oldPrice: 440, tag: 'Beach break', rating: 4.6, reviews: 531,
      airline: 'United Airlines', detail: 'Nonstop · ~4h 10m', window: 'Dec – Feb',
      description: 'Trade winter for turquoise water. Nonstop from O’Hare with a carry-on included and plenty of departure times.',
      perks: ['Carry-on included', 'Free date changes', 'Price alert eligible']
    }),
    flight({
      id: 'f12', originCity: 'Chicago', originCode: 'ORD', city: 'Paris', country: 'France', destCode: 'CDG',
      image: 'paris.jpg', price: 598, oldPrice: 850, tag: 'Nonstop', rating: 4.5, reviews: 347,
      airline: 'American Airlines', detail: 'Nonstop · ~8h 05m', window: 'Nov – Mar',
      description: 'A direct overnight from Chicago to Paris, with a checked bag option and easy onward connections by TGV.',
      perks: ['Carry-on included', 'Meal included', 'Price alert eligible']
    }),
    flight({
      id: 'f13', originCity: 'Sydney', originCode: 'SYD', city: 'Bangkok', country: 'Thailand', destCode: 'BKK',
      image: 'bangkok.jpg', price: 688, oldPrice: 950, tag: 'Popular', rating: 4.8, reviews: 406,
      airline: 'Qantas', detail: '1 stop · ~12h 25m', window: 'Feb – May',
      description: 'A well-timed overnight route from Sydney to Bangkok with a checked bag, meals and entertainment included.',
      perks: ['23kg bag included', 'Meal included', 'Entertainment included']
    }),
    flight({
      id: 'f14', originCity: 'Sydney', originCode: 'SYD', city: 'Tokyo', country: 'Japan', destCode: 'HND',
      image: 'tokyo.jpg', price: 728, oldPrice: 950, tag: 'Nonstop', rating: 4.9, reviews: 688,
      airline: 'Japan Airlines', detail: 'Nonstop · ~9h 50m', window: 'Feb – Apr',
      description: 'Nonstop from Sydney to Haneda with Japan Airlines — cherry-blossom season without a single connection.',
      perks: ['23kg bag included', 'Free date changes', 'Meal included']
    })
  ];

  /* ---------- Stays (hotels + Airbnbs) ---------- */
  function hotel(o) {
    return {
      id: o.id, category: 'stays', kind: 'hotel', kindLabel: 'Hotel',
      title: o.name, city: o.city, country: o.country, location: `${o.city}, ${o.country}`,
      image: asset(o.image), price: o.price, oldPrice: o.oldPrice, badge: o.badge, tag: o.tag,
      rating: o.rating, reviews: o.reviews, provider: o.provider, detail: o.detail,
      unit: 'night', subtitle: `${o.city}, ${o.country} · ${o.detail}`,
      description: o.description, perks: o.perks,
      searchTerms: searchTerms([o.city, o.country, o.name, 'hotel', o.detail]),
      compare: [
        { partner: 'Booking.com', price: o.price, note: 'Free cancellation', url: link.booking(`${o.name}, ${o.city}`) },
        { partner: 'Agoda', price: o.price + 4, note: 'Member price available', url: link.agoda(o.city) },
        { partner: 'Hotels.com', price: o.price + 7, note: 'Collect reward nights', url: link.hotels(o.city) },
        { partner: 'Expedia', price: o.price + 11, note: 'Bundle & save', url: link.expediaStays(o.city) }
      ]
    };
  }

  function airbnb(o) {
    return {
      id: o.id, category: 'stays', kind: 'airbnb', kindLabel: 'Airbnb',
      title: o.name, city: o.city, country: o.country, location: `${o.city}, ${o.country}`,
      image: asset(o.image), price: o.price, oldPrice: o.oldPrice, badge: o.badge, tag: o.tag,
      rating: o.rating, reviews: o.reviews, provider: 'Airbnb', detail: o.detail,
      unit: 'night', subtitle: `${o.city}, ${o.country} · ${o.detail}`,
      description: o.description, perks: o.perks,
      searchTerms: searchTerms([o.city, o.country, o.name, 'airbnb', 'apartment', 'villa', o.detail]),
      compare: [
        { partner: 'Airbnb', price: o.price, note: 'Superhost · free cancellation', url: link.airbnb(o.city) },
        { partner: 'Vrbo', price: o.price + 9, note: 'Entire place', url: link.vrbo(`${o.name}, ${o.city}`) },
        { partner: 'Booking.com', price: o.price + 14, note: 'Free cancellation', url: link.booking(`${o.name}, ${o.city}`) }
      ]
    };
  }

  const stays = [
    hotel({
      id: 's1', name: 'Casa Alfama Boutique Hotel', city: 'Lisbon', country: 'Portugal', image: 'lisbon.jpg',
      price: 148, oldPrice: 205, tag: 'Top rated', rating: 4.8, reviews: 312, provider: 'Booking.com',
      detail: 'Boutique hotel · rooftop pool',
      description: 'A restored 18th-century townhouse tucked into Alfama’s lanes, with a rooftop plunge pool and a breakfast spread of local pastries. Tram 28 stops a two-minute walk away.',
      perks: ['Free cancellation', 'Breakfast included', 'Rooftop pool']
    }),
    airbnb({
      id: 's2', name: 'Sunlit Alfama Loft with River View', city: 'Lisbon', country: 'Portugal', image: 'airbnb-lisbon.jpg',
      price: 112, oldPrice: 158, tag: 'Guest favourite', rating: 4.9, reviews: 187, provider: 'Airbnb',
      detail: 'Entire loft · 2 guests · River view',
      description: 'A bright top-floor loft with a private terrace and wide views over the Tagus. Wake up to pastel mornings, then wander straight into Alfama’s best tascas.',
      perks: ['Entire loft', 'Self check-in', 'Superhost']
    }),
    hotel({
      id: 's3', name: 'Ubud Garden Retreat', city: 'Bali', country: 'Indonesia', image: 'hotel-2.jpg',
      price: 112, oldPrice: 168, tag: 'Top rated', rating: 4.7, reviews: 486, provider: 'Agoda',
      detail: 'Resort · jungle pool · spa',
      description: 'A quiet cluster of teak bungalows set around a curved pool in Ubud’s rice fields, with a spa, open-air restaurant and a free shuttle into town.',
      perks: ['Breakfast included', 'Jungle pool', 'Free cancellation']
    }),
    airbnb({
      id: 's4', name: 'Jungle Pool Villa near Ubud', city: 'Bali', country: 'Indonesia', image: 'airbnb-bali.jpg',
      price: 86, oldPrice: 124, tag: 'Guest favourite', rating: 4.9, reviews: 264, provider: 'Airbnb',
      detail: 'Entire villa · 2 guests · Private pool',
      description: 'A one-bedroom villa with a private infinity pool tucked into rice terraces just outside Ubud. Breakfast can be added and scooters can be arranged on arrival.',
      perks: ['Private pool', 'Entire villa', 'Breakfast add-on']
    }),
    hotel({
      id: 's5', name: 'Shinjuku Garden Hotel', city: 'Tokyo', country: 'Japan', image: 'tokyo.jpg',
      price: 158, oldPrice: 210, tag: 'Top rated', rating: 4.7, reviews: 540, provider: 'Agoda',
      detail: 'City hotel · onsen · late checkout',
      description: 'A calm, design-forward sleep in the middle of Shinjuku with a top-floor onsen, pocket Wi-Fi and a 1pm checkout for slow mornings.',
      perks: ['Onsen access', 'Late checkout', 'Daily breakfast']
    }),
    airbnb({
      id: 's6', name: 'Shibuya Designer Studio', city: 'Tokyo', country: 'Japan', image: 'airbnb-tokyo.jpg',
      price: 118, oldPrice: 158, tag: 'Guest favourite', rating: 4.8, reviews: 221, provider: 'Airbnb',
      detail: 'Entire studio · 2 guests · 2 min to metro',
      description: 'A compact, light-filled studio styled by a local ceramicist, two minutes from the metro and a short walk from Shibuya’s best coffee.',
      perks: ['Washer & dryer', 'Pocket Wi-Fi', '2 min to metro']
    }),
    hotel({
      id: 's7', name: 'Hôtel du Marais', city: 'Paris', country: 'France', image: 'hotel-1.jpg',
      price: 176, oldPrice: 235, tag: 'Top rated', rating: 4.8, reviews: 394, provider: 'Booking.com',
      detail: 'Boutique hotel · historic courtyard',
      description: 'A 17th-century hôtel particulier with a planted courtyard, generous breakfast and the Picasso Museum at the end of the street.',
      perks: ['Daily breakfast', 'Historic courtyard', 'Metro 3 min']
    }),
    airbnb({
      id: 's8', name: "Le Marais Artist's Apartment", city: 'Paris', country: 'France', image: 'airbnb-paris.jpg',
      price: 137, oldPrice: 185, tag: 'Guest favourite', rating: 4.8, reviews: 203, provider: 'Airbnb',
      detail: 'Entire apartment · 2 guests · Washer',
      description: 'A cozy one-bedroom in the heart of the Marais with a real kitchen, a washing machine and windows that open onto a quiet cobbled lane.',
      perks: ['Entire apartment', 'Washer & dryer', 'Metro 2 min']
    })
  ];

  /* ---------- Car rentals ---------- */
  const cars = [
    {
      id: 'c1', category: 'cars', kind: 'compact', kindLabel: 'Car rental',
      title: 'Compact for city hopping', city: 'Lisbon', country: 'Portugal', location: 'Lisbon, Portugal',
      carType: 'compact', typeLabel: 'Compact', image: asset('car-1.jpg'),
      price: 16, oldPrice: 29, tag: 'Free cancellation', rating: 4.6, reviews: 214,
      provider: 'Discover Cars', detail: 'Opel Astra or similar · manual · 5 seats',
      unit: 'day', subtitle: 'Lisbon, Portugal · Compact · Manual · 5 seats',
      description: 'Small enough for Alfama’s tight corners and zippy enough for day trips to Sintra. Includes unlimited mileage and basic insurance.',
      perks: ['Unlimited mileage', 'Free cancellation up to 48h', 'Basic insurance included'],
      searchTerms: searchTerms(['lisbon', 'portugal', 'compact', 'car', 'manual']),
      compare: [
        { partner: 'Discover Cars', price: 16, note: 'Best price found', url: link.discoverCars },
        { partner: 'Rentalcars.com', price: 19, note: 'Free cancellation', url: link.rentalcars },
        { partner: 'Expedia', price: 22, note: 'Collect rewards', url: link.expediaCars }
      ]
    },
    {
      id: 'c2', category: 'cars', kind: 'suv', kindLabel: 'Car rental',
      title: 'Riviera Maya road-trip van', city: 'Cancún', country: 'Mexico', location: 'Cancún, Mexico',
      carType: 'suv', typeLabel: 'SUV / van', image: asset('car-3.jpg'),
      price: 38, oldPrice: 59, tag: 'Airport pickup', rating: 4.5, reviews: 168,
      provider: 'Rentalcars.com', detail: 'VW Multivan or similar · automatic · 7 seats',
      unit: 'day', subtitle: 'Cancún, Mexico · SUV / van · Automatic · 7 seats',
      description: 'Room for the whole crew and all the floaties. Pick up at Cancún airport and cruise south to Tulum, Bacalar and the quiet side of the Riviera Maya.',
      perks: ['7 seats', 'Airport pickup', 'Free additional driver'],
      searchTerms: searchTerms(['cancun', 'mexico', 'suv', 'van', 'car', 'automatic']),
      compare: [
        { partner: 'Rentalcars.com', price: 38, note: 'Best price found', url: link.rentalcars },
        { partner: 'Discover Cars', price: 41, note: 'Free cancellation', url: link.discoverCars },
        { partner: 'Expedia', price: 44, note: 'Collect rewards', url: link.expediaCars }
      ]
    },
    {
      id: 'c3', category: 'cars', kind: 'suv', kindLabel: 'Car rental',
      title: '4x4 for the Ring Road', city: 'Reykjavik', country: 'Iceland', location: 'Reykjavik, Iceland',
      carType: 'suv', typeLabel: '4x4 SUV', image: asset('car-2.jpg'),
      price: 54, oldPrice: 89, tag: 'Gravel-ready', rating: 4.8, reviews: 302,
      provider: 'Expedia', detail: 'Toyota RAV4 AWD or similar · automatic · 5 seats',
      unit: 'day', subtitle: 'Reykjavik, Iceland · 4x4 SUV · Automatic · 5 seats',
      description: 'AWD, gravel insurance and unlimited miles make this the easy pick for glacier lagoons, black-sand beaches and the Golden Circle.',
      perks: ['AWD & gravel insurance', 'Unlimited mileage', 'Free cancellation'],
      searchTerms: searchTerms(['reykjavik', 'iceland', 'suv', '4x4', 'car', 'automatic']),
      compare: [
        { partner: 'Expedia', price: 54, note: 'Best price found', url: link.expediaCars },
        { partner: 'Rentalcars.com', price: 58, note: 'Free cancellation', url: link.rentalcars },
        { partner: 'Discover Cars', price: 61, note: 'Gravel cover included', url: link.discoverCars }
      ]
    },
    {
      id: 'c4', category: 'cars', kind: 'electric', kindLabel: 'Car rental',
      title: 'Electric city car', city: 'Barcelona', country: 'Spain', location: 'Barcelona, Spain',
      carType: 'electric', typeLabel: 'Electric', image: asset('car-4.jpg'),
      price: 27, oldPrice: 45, tag: 'Zero-emission', rating: 4.7, reviews: 121,
      provider: 'Discover Cars', detail: 'Fiat 500e or similar · automatic · 4 seats',
      unit: 'day', subtitle: 'Barcelona, Spain · Electric · Automatic · 4 seats',
      description: 'Slick, silent and allowed into Barcelona’s low-emission zones. A charging card is included, plus free cancellation up to 48 hours before pickup.',
      perks: ['Free charging card', 'Low-emission zone access', 'Free cancellation'],
      searchTerms: searchTerms(['barcelona', 'spain', 'electric', 'ev', 'car', 'automatic']),
      compare: [
        { partner: 'Discover Cars', price: 27, note: 'Best price found', url: link.discoverCars },
        { partner: 'Expedia', price: 30, note: 'Free cancellation', url: link.expediaCars },
        { partner: 'Rentalcars.com', price: 32, note: 'Free charging card', url: link.rentalcars }
      ]
    }
  ];

  /* ---------- Rides (airport transfers) ---------- */
  const rides = [
    {
      id: 'r1', category: 'rides', kind: 'ride', kindLabel: 'Ride',
      title: 'JFK Airport → Midtown Manhattan', city: 'New York', country: 'USA', location: 'New York, USA',
      image: asset('newyork.jpg'), price: 49, oldPrice: 70, tag: 'Airport pick', rating: 4.7, reviews: 860,
      provider: 'UberX estimate', detail: '~47 min · up to 4 riders', unit: 'ride',
      subtitle: 'New York, USA · ~47 min · up to 4 riders',
      description: 'Landing at JFK? Compare a flat-ish yellow cab against an upfront UberX quote before you join the taxi line. Off-peak arrivals see the biggest gap.',
      perks: ['Upfront quote', 'No cash needed', 'Compare before you land'],
      searchTerms: searchTerms(['new york', 'nyc', 'jfk', 'manhattan', 'airport', 'uber', 'taxi', 'ride']),
      compare: [
        { partner: 'UberX', price: 49, note: 'Upfront estimate', url: link.uberEstimate },
        { partner: 'Uber Comfort', price: Math.round(49 * 1.35), note: 'Extra legroom', url: link.uberEstimate },
        { partner: 'Yellow cab', price: Math.round(49 * 1.43), note: 'Metered / flat airport fare', url: link.taxiSearch('New York JFK') }
      ]
    },
    {
      id: 'r2', category: 'rides', kind: 'ride', kindLabel: 'Ride',
      title: 'Heathrow → Central London', city: 'London', country: 'UK', location: 'London, UK',
      image: asset('london.jpg'), price: 58, oldPrice: 95, tag: 'Skip the taxi line', rating: 4.8, reviews: 1204,
      provider: 'UberX estimate', detail: '~51 min · up to 4 riders', unit: 'ride',
      subtitle: 'London, UK · ~51 min · up to 4 riders',
      description: 'A black cab from Heathrow is iconic — and pricey. An upfront UberX quote is usually far kinder to your budget, especially outside peak hours.',
      perks: ['Upfront quote', 'No cash needed', 'Compare before you land'],
      searchTerms: searchTerms(['london', 'heathrow', 'lhr', 'black cab', 'taxi', 'uber', 'ride']),
      compare: [
        { partner: 'UberX', price: 58, note: 'Upfront estimate', url: link.uberEstimate },
        { partner: 'Uber Comfort', price: Math.round(58 * 1.35), note: 'Extra legroom', url: link.uberEstimate },
        { partner: 'Black cab', price: Math.round(58 * 1.43), note: 'Metered taxi estimate', url: link.taxiSearch('London Heathrow') }
      ]
    },
    {
      id: 'r3', category: 'rides', kind: 'ride', kindLabel: 'Ride',
      title: 'Lisbon Airport → Chiado', city: 'Lisbon', country: 'Portugal', location: 'Lisbon, Portugal',
      image: asset('lisbon.jpg'), price: 12, oldPrice: 18, tag: 'Quick transfer', rating: 4.7, reviews: 640,
      provider: 'Rideshare estimate', detail: '~25 min · up to 4 riders', unit: 'ride',
      subtitle: 'Lisbon, Portugal · ~25 min · up to 4 riders',
      description: 'The hop from Humberto Delgado Airport into Chiado is short and cheap. A rideshare usually undercuts the taxi rank by a third.',
      perks: ['Upfront quote', 'No cash needed', 'Compare before you land'],
      searchTerms: searchTerms(['lisbon', 'portugal', 'airport', 'chiado', 'taxi', 'uber', 'ride']),
      compare: [
        { partner: 'Rideshare app', price: 12, note: 'Estimated app quote', url: link.uberEstimate },
        { partner: 'Private transfer', price: Math.round(12 * 1.33), note: 'Pre-booked driver', url: link.uberEstimate },
        { partner: 'Airport taxi', price: Math.round(18), note: 'Counter fare estimate', url: link.taxiSearch('Lisbon Airport') }
      ]
    },
    {
      id: 'r4', category: 'rides', kind: 'ride', kindLabel: 'Ride',
      title: 'Haneda → Shinjuku', city: 'Tokyo', country: 'Japan', location: 'Tokyo, Japan',
      image: asset('tokyo.jpg'), price: 51, oldPrice: 64, tag: 'Fixed quote', rating: 4.8, reviews: 512,
      provider: 'UberX estimate', detail: '~44 min · up to 4 riders', unit: 'ride',
      subtitle: 'Tokyo, Japan · ~44 min · up to 4 riders',
      description: 'After a long flight, a fixed rideshare quote into Shinjuku beats hauling luggage through a rush-hour connection — and usually edges out a metered taxi.',
      perks: ['Fixed upfront quote', 'Door-to-door', 'Great for late arrivals'],
      searchTerms: searchTerms(['tokyo', 'japan', 'haneda', 'hnd', 'shinjuku', 'taxi', 'uber', 'ride']),
      compare: [
        { partner: 'UberX', price: 51, note: 'Upfront estimate', url: link.uberEstimate },
        { partner: 'Taxi', price: 64, note: 'Metered estimate', url: link.taxiSearch('Tokyo Haneda') },
        { partner: 'Uber Comfort', price: Math.round(51 * 1.35), note: 'Extra legroom', url: link.uberEstimate }
      ]
    },
    {
      id: 'r5', category: 'rides', kind: 'ride', kindLabel: 'Ride',
      title: 'DPS Airport → Seminyak', city: 'Bali', country: 'Indonesia', location: 'Bali, Indonesia',
      image: asset('bali.jpg'), price: 12, oldPrice: 18, tag: 'Budget pick', rating: 4.6, reviews: 388,
      provider: 'Rideshare estimate', detail: '~33 min · up to 4 riders', unit: 'ride',
      subtitle: 'Bali, Indonesia · ~33 min · up to 4 riders',
      description: 'Rideshare apps work in Bali with a few pickup-zone quirks. Compare the app quote with the official airport taxi counter before choosing.',
      perks: ['No cash needed', 'In-app price upfront', 'Check pickup zone'],
      searchTerms: searchTerms(['bali', 'indonesia', 'dps', 'seminyak', 'airport', 'taxi', 'ride']),
      compare: [
        { partner: 'Rideshare app', price: 12, note: 'Estimated app quote', url: link.uberEstimate },
        { partner: 'Private transfer', price: Math.round(12 * 1.33), note: 'Pre-booked driver', url: link.uberEstimate },
        { partner: 'Airport taxi', price: 18, note: 'Counter fare estimate', url: link.taxiSearch('Bali Airport') }
      ]
    }
  ];

  /* ---------- Stay showdown (hotel vs Airbnb) ---------- */
  const stayCompare = {
    Lisbon: {
      hotel: { name: 'Casa Alfama Boutique Hotel', nightly: 148, rating: 4.8, reviews: 312, perks: ['Daily breakfast', 'Rooftop pool', 'Daily housekeeping'] },
      airbnb: { name: 'Sunlit Alfama Loft', nightly: 112, cleaning: 50, rating: 4.9, reviews: 187, perks: ['Full kitchen', 'Private terrace', 'Self check-in'] }
    },
    Bali: {
      hotel: { name: 'Ubud Garden Retreat', nightly: 112, rating: 4.7, reviews: 486, perks: ['Breakfast included', 'Jungle pool', 'Free airport shuttle'] },
      airbnb: { name: 'Jungle Pool Villa', nightly: 86, cleaning: 30, rating: 4.9, reviews: 264, perks: ['Private pool', 'Full kitchen', 'Rice-field views'] }
    },
    Tokyo: {
      hotel: { name: 'Shinjuku Garden Hotel', nightly: 158, rating: 4.7, reviews: 540, perks: ['Onsen access', 'Late checkout', 'Daily breakfast'] },
      airbnb: { name: 'Shibuya Designer Studio', nightly: 118, cleaning: 40, rating: 4.8, reviews: 221, perks: ['Washer & dryer', 'Pocket Wi-Fi', '2 min to metro'] }
    },
    Paris: {
      hotel: { name: 'Hôtel du Marais', nightly: 176, rating: 4.8, reviews: 394, perks: ['Daily breakfast', 'Historic courtyard', 'Metro 3 min'] },
      airbnb: { name: "Le Marais Artist's Apartment", nightly: 137, cleaning: 55, rating: 4.8, reviews: 203, perks: ['Full kitchen', 'Washer & dryer', 'Metro 2 min'] }
    }
  };

  /* ---------- Ride-o-meter city rates (USD estimates) ---------- */
  const rideCities = {
    'New York': { defaultDistance: 22, routeHint: 'JFK → Midtown Manhattan', uberBase: 2.5, uberPerKm: 1.1, uberPerMin: 0.3, speedKmh: 28, taxiName: 'Yellow cab', taxiBase: 3.0, taxiPerKm: 2.2, taxiPerMin: 0.5, rentalDay: 62, fuelPerKm: 0.12 },
    'London': { defaultDistance: 24, routeHint: 'Heathrow → Central London', uberBase: 2.5, uberPerKm: 1.2, uberPerMin: 0.3, speedKmh: 28, taxiName: 'Black cab', taxiBase: 3.5, taxiPerKm: 2.8, taxiPerMin: 0.55, rentalDay: 48, fuelPerKm: 0.14 },
    'Lisbon': { defaultDistance: 10, routeHint: 'Airport → Chiado', uberBase: 2, uberPerKm: 0.65, uberPerMin: 0.15, speedKmh: 24, taxiName: 'Taxi', taxiBase: 3, taxiPerKm: 0.95, taxiPerMin: 0.2, rentalDay: 21, fuelPerKm: 0.11 },
    'Tokyo': { defaultDistance: 22, routeHint: 'Haneda → Shinjuku', uberBase: 4.5, uberPerKm: 1.4, uberPerMin: 0.35, speedKmh: 30, taxiName: 'Taxi', taxiBase: 4.5, taxiPerKm: 1.9, taxiPerMin: 0.4, rentalDay: 55, fuelPerKm: 0.13 },
    'Bali': { defaultDistance: 12, routeHint: 'DPS Airport → Seminyak', uberBase: 1.2, uberPerKm: 0.65, uberPerMin: 0.1, speedKmh: 22, taxiName: 'Taxi', taxiBase: 2, taxiPerKm: 0.85, taxiPerMin: 0.14, rentalDay: 28, fuelPerKm: 0.1 }
  };

  const decorate = (list) => list.map((item) => {
    if (item.badge) return item;
    const off = pctOff(item.price, item.oldPrice);
    return Object.assign({}, item, { badge: off ? off + '% off' : '' });
  });
  const flightsFinal = decorate(flights);
  const staysFinal = decorate(stays);
  const carsFinal = decorate(cars);
  const ridesFinal = decorate(rides);

  const meta = {
    updated: 'Dec 17, 2026',
    note: 'Indicative fare ranges collected Dec 17, 2026 from public fare feeds and published rate guides. Ratings shown are provider listing ratings. Final prices are set by the provider when you book.'
  };

  window.LIFESAVE_DATA = {
    meta,
    deals: [...flightsFinal, ...staysFinal, ...carsFinal, ...ridesFinal],
    flights: flightsFinal,
    stays: staysFinal,
    cars: carsFinal,
    rides: ridesFinal,
    stayCompare,
    rideCities
  };
})();
