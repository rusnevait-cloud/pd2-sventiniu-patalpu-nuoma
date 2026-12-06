// Savininko erdvės:
const express = require('express');
const db = require('../db');
const cities = require('../data/lt-cities');
const photos = require('./photos');
const { requireRole } = require('../middleware/common');
const { setBackUrl, loadOwnVenue } = require('../middleware/owner-venue');
const router = express.Router();

router.use(requireRole('owner', 'admin'));
router.use(setBackUrl);

// Pagalbinės funkcijos
function makeSlug(name) {
  const letters = { ą: 'a', č: 'c', ę: 'e', ė: 'e', į: 'i', š: 's', ų: 'u', ū: 'u', ž: 'z' };
  let slug = '';
  for (const char of name.toLowerCase()) {
    if (letters[char]) {
      slug += letters[char];
    } else if (/[a-z0-9]/.test(char)) {
      slug += char;
    } else {
      slug += '-';
    }
  }
  
  slug = slug.replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
  if (slug === '') {
    slug = 'erdve';
  }

  
  let uniqueSlug = slug;
  let number = 2;
  while (db.prepare('SELECT 1 FROM venues WHERE slug = ?').get(uniqueSlug)) {
    uniqueSlug = slug + '-' + number;
    number++;
  }
  return uniqueSlug;
}


function validateVenue(body, currentCity) {
  const values = {
    name: String(body.name || '').trim(),
    city: String(body.city || '').trim(),
    description: String(body.description || '').trim(),
    capacity: String(body.capacity || '').trim(),
    price: String(body.price || '').trim().replace(',', '.'),
    category_id: String(body.category_id || ''),
    amenities: [].concat(body.amenities || []) 
  };
  const errors = {};

  if (values.name.length < 3 || values.name.length > 120) {
    errors.name = 'Pavadinimas turi būti 3–120 simbolių.';
  }
  
  if (!cities.ALL.includes(values.city) && values.city !== currentCity) {
    errors.city = 'Pasirinkite miestą iš sąrašo.';
  }
  if (values.description.length > 2000) {
    errors.description = 'Aprašymas negali viršyti 2000 simbolių.';
  }
  const capacity = Number(values.capacity);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) {
    errors.capacity = 'Talpa: sveikas skaičius nuo 1 iki 10000.';
  }
  const price = Number(values.price);
  if (values.price === '' || isNaN(price) || price < 0 || price > 10000) {
    errors.price = 'Kaina: skaičius nuo 0 iki 10000.';
  }
  if (!db.prepare('SELECT 1 FROM categories WHERE id = ?').get(values.category_id)) {
    errors.category_id = 'Pasirinkite kategoriją iš sąrašo.';
  }
  for (const amenityId of values.amenities) {
    if (!db.prepare('SELECT 1 FROM amenities WHERE id = ?').get(amenityId)) {
      errors.amenities = 'Pasirinktas neegzistuojantis patogumas.';
    }
  }

  return { errors, values };
}


function showVenueForm(res, options) {
  res.render('owner/venue-form', {
    title: options.title,
    action: options.action,
    values: options.values,
    errors: options.errors || {},
    venueId: options.venueId || null,
    images: options.venueId ? photos.getVenueImages(options.venueId) : [],
    maxImages: photos.MAX_IMAGES,
    popularCities: cities.POPULAR,
    allCities: cities.ALL,
    categories: db.prepare('SELECT id, name FROM categories ORDER BY name').all(),
    amenities: db.prepare('SELECT id, name FROM amenities ORDER BY name').all()
  });
}


function saveAmenities(venueId, amenityIds) {
  db.prepare('DELETE FROM venue_amenities WHERE venue_id = ?').run(venueId);
  const insert = db.prepare('INSERT OR IGNORE INTO venue_amenities (venue_id, amenity_id) VALUES (?, ?)');
  for (const amenityId of amenityIds) {
    insert.run(venueId, amenityId);
  }
}

// Sąrašas 

router.get('/', (req, res) => {
  const venues = db.prepare(`
    SELECT v.id, v.name, v.city, v.capacity, v.price_per_hour_cents, v.is_published,
           c.name AS category_name,
           (SELECT COUNT(*) FROM bookings b WHERE b.venue_id = v.id) AS booking_count
      FROM venues v
      JOIN categories c ON c.id = v.category_id
     WHERE v.owner_id = ?
     ORDER BY v.name`).all(req.user.id);
  res.render('owner/venues', { title: 'Mano erdvės', venues });
});

//  Sukūrimas 

router.get('/new', (req, res) => {
  showVenueForm(res, {
    title: 'Nauja erdvė',
    action: '/owner/venues',
    values: { name: '', city: '', description: '', capacity: '', price: '', category_id: '', amenities: [] }
  });
});

router.post('/', (req, res) => {
  const { errors, values } = validateVenue(req.body, null);
  if (Object.keys(errors).length > 0) {
    res.status(400);
    return showVenueForm(res, { title: 'Nauja erdvė', action: '/owner/venues', values, errors });
  }


  const result = db.prepare(`
    INSERT INTO venues (owner_id, category_id, name, slug, description, city, capacity, price_per_hour_cents, is_published)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`)
    .run(req.user.id, Number(values.category_id), values.name, makeSlug(values.name), values.description || null,
      values.city, Number(values.capacity), Math.round(Number(values.price) * 100));
  const newId = result.lastInsertRowid;
  saveAmenities(newId, values.amenities);

  req.session.flash = { type: 'ok', text: 'Erdvė sukurta. Dabar galite pridėti nuotraukų. Erdvė bus matoma kataloge po administratoriaus patvirtinimo.' };
  res.redirect(`/owner/venues/${newId}/edit#nuotraukos`);
});

//  Redagavimas 

router.get('/:id(\\d+)/edit', loadOwnVenue, (req, res) => {
  const venue = req.venue;
  const amenityRows = db.prepare('SELECT amenity_id FROM venue_amenities WHERE venue_id = ?').all(venue.id);
  showVenueForm(res, {
    title: 'Redaguoti erdvę',
    action: `/owner/venues/${venue.id}`,
    venueId: venue.id,
    values: {
      name: venue.name,
      city: venue.city,
      description: venue.description || '',
      capacity: String(venue.capacity),
      price: (venue.price_per_hour_cents / 100).toFixed(2),
      category_id: String(venue.category_id),
      amenities: amenityRows.map((row) => String(row.amenity_id))
    }
  });
});

router.post('/:id(\\d+)', loadOwnVenue, (req, res) => {
  const venue = req.venue;
  const { errors, values } = validateVenue(req.body, venue.city);
  if (Object.keys(errors).length > 0) {
    res.status(400);
    return showVenueForm(res, { title: 'Redaguoti erdvę', action: `/owner/venues/${venue.id}`, venueId: venue.id, values, errors });
  }

  db.prepare(`
    UPDATE venues SET category_id = ?, name = ?, description = ?, city = ?, capacity = ?, price_per_hour_cents = ?
     WHERE id = ?`)
    .run(Number(values.category_id), values.name, values.description || null, values.city,
      Number(values.capacity), Math.round(Number(values.price) * 100), venue.id);
  saveAmenities(venue.id, values.amenities);

  req.session.flash = { type: 'ok', text: 'Erdvės duomenys atnaujinti.' };
  res.redirect(res.locals.backUrl);
});

//  Šalinimas 

function countBookings(venueId) {
  return db.prepare('SELECT COUNT(*) AS n FROM bookings WHERE venue_id = ?').get(venueId).n;
}


router.get('/:id(\\d+)/delete', loadOwnVenue, (req, res) => {
  res.render('owner/venue-delete', { title: 'Šalinti erdvę', venue: req.venue, bookings: countBookings(req.venue.id) });
});

router.post('/:id(\\d+)/delete', loadOwnVenue, (req, res) => {
  const venue = req.venue;
  if (req.body.confirm !== 'yes') {
    req.session.flash = { type: 'error', text: 'Šalinimas nepatvirtintas.' };
    return res.redirect(`/owner/venues/${venue.id}/delete`);
  }

 
  const bookingCount = countBookings(venue.id);
  if (bookingCount > 0) {
    req.session.flash = { type: 'error', text: `Erdvės pašalinti negalima: ji turi ${bookingCount} rezervacij(ų). Galite ją redaguoti.` };
    return res.redirect(res.locals.backUrl);
  }

  photos.deleteAllPhotoFiles(venue.id); 
  db.prepare('DELETE FROM venues WHERE id = ?').run(venue.id); 
  req.session.flash = { type: 'ok', text: `Erdvė „${venue.name}“ pašalinta.` };
  res.redirect(res.locals.backUrl);
});

module.exports = router;
