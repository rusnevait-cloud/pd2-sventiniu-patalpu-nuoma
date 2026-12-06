// Rezervacijos
const express = require('express');
const db = require('../db');
const { requireRole, httpError } = require('../middleware/common');
// review
const { canReview } = require('./reviews');
const router = express.Router();

const HOURS_PER_DAY = 8;      
const SERVICE_FEE = 0.05;     


function today() {
  return new Date().toISOString().slice(0, 10);
}


function nextDay(date) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}


function overlapsDay(start, end, date) {
  return start < date + ' 23:59' && end > date + ' 00:00';
}


function getBusyPeriods(venueId) {
  const from = today() + ' 00:00';
  const bookings = db.prepare(`
    SELECT start_time, end_time FROM bookings
     WHERE venue_id = ? AND status IN ('pending', 'confirmed') AND end_time > ?`).all(venueId, from);
  const blocks = db.prepare(`
    SELECT start_time, end_time FROM availability_blocks
     WHERE venue_id = ? AND end_time > ?`).all(venueId, from);
  return bookings.concat(blocks);
}


function isDateBusy(venueId, date) {
  const periods = getBusyPeriods(venueId);
  for (const period of periods) {
    if (overlapsDay(period.start_time, period.end_time, date)) {
      return true;
    }
  }
  return false;
}


function getBusyDates(venueId) {
  const busyDates = [];
  const periods = getBusyPeriods(venueId);
  for (const period of periods) {
    let day = period.start_time.slice(0, 10);
    const lastDay = period.end_time.slice(0, 10);
    while (day <= lastDay) {
      const isNew = !busyDates.includes(day);
      if (day >= today() && isNew && overlapsDay(period.start_time, period.end_time, day)) {
        busyDates.push(day);
      }
      day = nextDay(day);
    }
  }
  return busyDates.sort();
}


function validateBooking(body, venue) {
  const values = {
    date: String(body.date || '').trim(),
    guests: String(body.guests || '').trim()
  };
  const errors = {};

  const isDate = /^\d{4}-\d{2}-\d{2}$/.test(values.date) && !isNaN(Date.parse(values.date));
  if (!isDate || values.date < today()) {
    errors.date = 'Pasirinkite šiandienos ar vėlesnę datą.';
  } else if (isDateBusy(venue.id, values.date)) {
    errors.date = 'Ši data jau užimta. Pasirinkite kitą.';
  }

  const guests = Number(values.guests);
  if (!Number.isInteger(guests) || guests < 1 || guests > venue.capacity) {
    errors.guests = `Svečių skaičius: nuo 1 iki ${venue.capacity}.`;
  }

  return { errors, values };
}


function loadVenue(req, res, next) {
  const venue = db.prepare('SELECT id, name, city, capacity, price_per_hour_cents, is_published FROM venues WHERE id = ?').get(req.params.id);
  if (!venue || !venue.is_published) {
    return next(httpError(404, 'Erdvė nerasta.'));
  }
  req.venue = venue;
  next();
}

function showBookingForm(res, venue, errors, values) {
  res.render('bookings/form', {
    title: 'Rezervacija',
    venue,
    errors,
    values,
    busyDates: getBusyDates(venue.id)
  });
}

// KLIENTAS 


router.get('/venues/:id(\\d+)/book', requireRole('customer'), loadVenue, (req, res) => {
  showBookingForm(res, req.venue, {}, { date: '', guests: '' });
});

router.post('/venues/:id(\\d+)/book', requireRole('customer'), loadVenue, (req, res) => {
  const venue = req.venue;
  const { errors, values } = validateBooking(req.body, venue);

  if (Object.keys(errors).length > 0) {
    res.status(400);
    return showBookingForm(res, venue, errors, values);
  }

 
  const basePrice = HOURS_PER_DAY * venue.price_per_hour_cents;
  const fee = Math.round(basePrice * SERVICE_FEE);

  db.prepare(`
    INSERT INTO bookings (venue_id, customer_id, start_time, end_time, guests,
                          price_snapshot_cents, service_fee_cents, total_price_cents, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`)
    .run(venue.id, req.user.id, values.date + ' 00:00', values.date + ' 23:59', Number(values.guests),
      venue.price_per_hour_cents, fee, basePrice + fee);

  req.session.flash = { type: 'ok', text: 'Rezervacija sukurta ir laukia savininko patvirtinimo.' };
  res.redirect('/my/bookings');
});


router.get('/my/bookings', requireRole('customer'), (req, res) => {
  const bookings = db.prepare(`
    SELECT b.id, b.start_time, b.guests, b.total_price_cents, b.status,
           v.id AS venue_id, v.name AS venue_name,
           u.full_name AS owner_name, u.phone AS owner_phone,
           (SELECT COUNT(*) FROM reviews r WHERE r.booking_id = b.id) AS review_count
      FROM bookings b
      JOIN venues v ON v.id = b.venue_id
      JOIN users u ON u.id = v.owner_id
     WHERE b.customer_id = ?
     ORDER BY b.start_time DESC`).all(req.user.id);
  // review
  for (const booking of bookings) {
    booking.can_review = canReview(booking);
  }
  res.render('bookings/my', { title: 'Mano rezervacijos', bookings });
});


router.post('/my/bookings/:id(\\d+)/cancel', requireRole('customer'), (req, res) => {
  const result = db.prepare(`
    UPDATE bookings SET status = 'cancelled'
     WHERE id = ? AND customer_id = ? AND status IN ('pending', 'confirmed')`).run(req.params.id, req.user.id);

  if (result.changes > 0) {
    req.session.flash = { type: 'ok', text: 'Rezervacija atšaukta.' };
  } else {
    req.session.flash = { type: 'error', text: 'Šios rezervacijos atšaukti negalima.' };
  }
  res.redirect('/my/bookings');
});

// SAVININKAS 


router.get('/owner/bookings', requireRole('owner'), (req, res) => {
  const bookings = db.prepare(`
    SELECT b.id, b.start_time, b.end_time, b.guests, b.total_price_cents, b.status,
           v.name AS venue_name,
           u.full_name AS customer_name, u.email AS customer_email, u.phone AS customer_phone
      FROM bookings b
      JOIN venues v ON v.id = b.venue_id
      JOIN users u ON u.id = b.customer_id
     WHERE v.owner_id = ?
     ORDER BY b.status = 'pending' DESC, b.start_time DESC`).all(req.user.id);
  res.render('owner/bookings', { title: 'Gautos rezervacijos', bookings });
});


router.post('/owner/bookings/:id(\\d+)/status', requireRole('owner'), (req, res, next) => {
  const newStatus = req.body.status;
  if (newStatus !== 'confirmed' && newStatus !== 'rejected') {
    return next(httpError(400, 'Neteisinga užklausa.'));
  }

  const result = db.prepare(`
    UPDATE bookings SET status = ?
     WHERE id = ? AND status = 'pending'
       AND venue_id IN (SELECT id FROM venues WHERE owner_id = ?)`).run(newStatus, req.params.id, req.user.id);

  if (result.changes === 0) {
    req.session.flash = { type: 'error', text: 'Šios rezervacijos pakeisti negalima.' };
  } else if (newStatus === 'confirmed') {
    req.session.flash = { type: 'ok', text: 'Rezervacija patvirtinta.' };
  } else {
    req.session.flash = { type: 'ok', text: 'Rezervacija atmesta.' };
  }
  res.redirect('/owner/bookings');
});

module.exports = router;
