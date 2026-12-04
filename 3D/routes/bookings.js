// Rezervacijos: klientas kuria ir mato, savininkas tvirtina
const express = require('express');
const db = require('../db');
const { requireRole } = require('../middleware/common');
const router = express.Router();

function validate(body, venue) {
  const errors = {};
  const v = {
    date: String(body.date || '').trim(),
    guests: String(body.guests || '').trim()
  };
  const today = new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date) || isNaN(Date.parse(v.date)) || v.date < today) errors.date = 'Pasirinkite šiandienos ar vėlesnę datą.';
  if (!/^\d{1,5}$/.test(v.guests) || +v.guests < 1 || +v.guests > venue.capacity) errors.guests = `Svečių skaičius: nuo 1 iki ${venue.capacity}.`;
  return { errors, values: v };
}
  const today = new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date) || isNaN(Date.parse(v.date)) || v.date < today) errors.date = 'Pasirinkite šiandienos ar vėlesnę datą.';
  if (!TIME_RE.test(v.start)) errors.start = 'Neteisingas pradžios laikas.';
  if (!TIME_RE.test(v.end)) errors.end = 'Neteisingas pabaigos laikas.';
  if (!errors.start && !errors.end && toMin(v.end) <= toMin(v.start)) errors.end = 'Pabaiga turi būti vėlesnė už pradžią.';
  if (!/^\d{1,5}$/.test(v.guests) || +v.guests < 1 || +v.guests > venue.capacity) errors.guests = `Svečių skaičius: nuo 1 iki ${venue.capacity}.`;
  return { errors, values: v };


function loadVenue(req, res, next) {
  const venue = db.prepare('SELECT id, name, city, capacity, price_per_hour_cents, is_published FROM venues WHERE id = ?').get(req.params.id);
  if (!venue || !venue.is_published) { const e = new Error('Erdvė nerasta.'); e.status = 404; return next(e); }
  req.venue = venue;
  next();
}

// KLIENTAS: rezervacijos forma
router.get('/venues/:id(\\d+)/book', requireRole('customer'), loadVenue, (req, res) => {
  res.render('bookings/form', { title: 'Rezervacija', venue: req.venue, errors: {}, values: { date: '', start: '', end: '', guests: '' } });
});

// KLIENTAS: rezervacijos sukūrimas
router.post('/venues/:id(\\d+)/book', requireRole('customer'), loadVenue, (req, res) => {
  const venue = req.venue;
  const { errors, values } = validate(req.body, venue);
  const start = `${values.date} 00:00`;
  const end = `${values.date} 23:59`;

  if (!Object.keys(errors).length) {
    const busy = db.prepare(`
      SELECT 1 FROM bookings WHERE venue_id = ? AND status IN ('pending','confirmed') AND start_time < ? AND end_time > ?
      UNION ALL
      SELECT 1 FROM availability_blocks WHERE venue_id = ? AND start_time < ? AND end_time > ?`)
      .get(venue.id, end, start, venue.id, end, start);
    if (busy) errors.date = 'Ši data jau užimta. Pasirinkite kitą.';
  }

  if (Object.keys(errors).length) {
    return res.status(400).render('bookings/form', { title: 'Rezervacija', venue, errors, values });
  }

  const base = Math.round(DAY_HOURS * venue.price_per_hour_cents);
  const fee = Math.round(base * 0.05);   // 5 % aptarnavimo mokestis
  db.prepare(`INSERT INTO bookings (venue_id, customer_id, start_time, end_time, guests,
                                    price_snapshot_cents, service_fee_cents, total_price_cents, status)
              VALUES (?,?,?,?,?,?,?,?, 'pending')`)
    .run(venue.id, req.user.id, start, end, +values.guests, venue.price_per_hour_cents, fee, base + fee);

  req.session.flash = { type: 'ok', text: 'Rezervacija sukurta ir laukia savininko patvirtinimo.' };
  res.redirect('/my/bookings'); // PRG
});

// KLIENTAS: mano rezervacijos
router.get('/my/bookings', requireRole('customer'), (req, res) => {
  const bookings = db.prepare(`
    SELECT b.id, b.start_time, b.end_time, b.guests, b.total_price_cents, b.status,
           v.id AS venue_id, v.name AS venue_name, u.full_name AS owner_name, u.phone AS owner_phone
      FROM bookings b
      JOIN venues v ON v.id = b.venue_id
      JOIN users u ON u.id = v.owner_id
     WHERE b.customer_id = ? ORDER BY b.start_time DESC`).all(req.user.id);
  res.render('bookings/my', { title: 'Mano rezervacijos', bookings });
});

// KLIENTAS: atšaukti savo rezervaciją
router.post('/my/bookings/:id(\\d+)/cancel', requireRole('customer'), (req, res) => {
  const r = db.prepare(`UPDATE bookings SET status = 'cancelled'
                         WHERE id = ? AND customer_id = ? AND status IN ('pending','confirmed')`)
    .run(req.params.id, req.user.id);
  req.session.flash = r.changes
    ? { type: 'ok', text: 'Rezervacija atšaukta.' }
    : { type: 'error', text: 'Šios rezervacijos atšaukti negalima.' };
  res.redirect('/my/bookings');
});

// SAVININKAS: gautos rezervacijos
router.get('/venues/:id(\\d+)/book', requireRole('customer'), loadVenue, (req, res) => {
  res.render('bookings/form', { title: 'Rezervacija', venue: req.venue, errors: {}, values: { date: '', guests: '' } });
});

// SAVININKAS: patvirtinti arba atmesti (tik savo erdvių rezervacijas)
router.post('/owner/bookings/:id(\\d+)/status', requireRole('owner'), (req, res, next) => {
  const status = { confirmed: 'confirmed', rejected: 'rejected' }[req.body.status];
  if (!status) { const e = new Error('Neteisinga užklausa.'); e.status = 400; return next(e); }
  const r = db.prepare(`UPDATE bookings SET status = ?
                         WHERE id = ? AND status = 'pending'
                           AND venue_id IN (SELECT id FROM venues WHERE owner_id = ?)`)
    .run(status, req.params.id, req.user.id);
  req.session.flash = r.changes
    ? { type: 'ok', text: status === 'confirmed' ? 'Rezervacija patvirtinta.' : 'Rezervacija atmesta.' }
    : { type: 'error', text: 'Šios rezervacijos pakeisti negalima.' };
  res.redirect('/owner/bookings');
});

module.exports = router;