// Administratorius
const express = require('express');
const db = require('../db');
const { requireRole, httpError } = require('../middleware/common');
const router = express.Router();

router.use(requireRole('admin'));

function count(sql, param) {
  if (param === undefined) {
    return db.prepare(sql).get().n;
  }
  return db.prepare(sql).get(param).n;
}

//  Pradinis puslapis 

router.get('/', (req, res) => {
  const stats = {
    users: count('SELECT COUNT(*) AS n FROM users'),
    venues: count('SELECT COUNT(*) AS n FROM venues'),
    pending: count('SELECT COUNT(*) AS n FROM venues WHERE is_published = 0'),
    bookings: count('SELECT COUNT(*) AS n FROM bookings')
  };
  res.render('admin/index', { title: 'Administravimas', stats });
});

//  Naudotojai 

router.get('/users', (req, res) => {
  const users = db.prepare(`
    SELECT u.id, u.full_name, u.email, u.role, u.is_active,
           (SELECT COUNT(*) FROM venues WHERE owner_id = u.id) AS venue_count,
           (SELECT COUNT(*) FROM bookings WHERE customer_id = u.id) AS booking_count
      FROM users u
     ORDER BY u.id`).all();
  res.render('admin/users', { title: 'Naudotojai', users });
});

// Randa naudotoją pagal :id
function loadUser(req, res, next) {
  const user = db.prepare('SELECT id, full_name, email, role, is_active FROM users WHERE id = ?').get(req.params.id);
  if (!user) {
    return next(httpError(404, 'Naudotojas nerastas.'));
  }
  req.target = user;
  next();
}

// Aktyvuoti / deaktyvuoti paskyrą
router.post('/users/:id(\\d+)/toggle-active', loadUser, (req, res) => {
  const target = req.target;
  if (target.id === req.user.id) {
    req.session.flash = { type: 'error', text: 'Savo paskyros deaktyvuoti negalima.' };
    return res.redirect('/admin/users');
  }

  if (target.is_active) {
    db.prepare('UPDATE users SET is_active = 0 WHERE id = ?').run(target.id);
    req.session.flash = { type: 'ok', text: `Naudotojo ${target.email} paskyra deaktyvuota.` };
  } else {
    db.prepare('UPDATE users SET is_active = 1 WHERE id = ?').run(target.id);
    req.session.flash = { type: 'ok', text: `Naudotojo ${target.email} paskyra aktyvuota.` };
  }
  res.redirect('/admin/users');
});

// Šalinimo patvirtinimo puslapis
router.get('/users/:id(\\d+)/delete', loadUser, (req, res) => {
  res.render('admin/user-delete', {
    title: 'Šalinti naudotoją',
    target: req.target,
    venues: count('SELECT COUNT(*) AS n FROM venues WHERE owner_id = ?', req.target.id),
    bookings: count('SELECT COUNT(*) AS n FROM bookings WHERE customer_id = ?', req.target.id)
  });
});

router.post('/users/:id(\\d+)/delete', loadUser, (req, res) => {
  const target = req.target;
  if (req.body.confirm !== 'yes') {
    req.session.flash = { type: 'error', text: 'Šalinimas nepatvirtintas.' };
    return res.redirect('/admin/users');
  }
  if (target.id === req.user.id) {
    req.session.flash = { type: 'error', text: 'Savo paskyros pašalinti negalima.' };
    return res.redirect('/admin/users');
  }

  const venues = count('SELECT COUNT(*) AS n FROM venues WHERE owner_id = ?', target.id);
  const bookings = count('SELECT COUNT(*) AS n FROM bookings WHERE customer_id = ?', target.id);
  if (venues > 0 || bookings > 0) {
    req.session.flash = { type: 'error', text: `Naudotojo pašalinti negalima: turi ${venues} erdvių ir ${bookings} rezervacijų. Vietoje to deaktyvuokite paskyrą.` };
    return res.redirect('/admin/users');
  }

  db.prepare('DELETE FROM users WHERE id = ?').run(target.id);
  req.session.flash = { type: 'ok', text: `Naudotojas ${target.email} pašalintas.` };
  res.redirect('/admin/users');
});

//  Erdvės 

router.get('/venues', (req, res) => {
  const venues = db.prepare(`
    SELECT v.id, v.name, v.city, v.is_published,
           c.name AS category_name, u.full_name AS owner_name,
           (SELECT COUNT(*) FROM bookings b WHERE b.venue_id = v.id) AS booking_count
      FROM venues v
      JOIN categories c ON c.id = v.category_id
      JOIN users u ON u.id = v.owner_id
     ORDER BY v.is_published, v.name`).all();
  res.render('admin/venues', { title: 'Visos erdvės', venues });
});

router.post('/venues/:id(\\d+)/publish', (req, res, next) => {
  const venue = db.prepare('SELECT id, name FROM venues WHERE id = ?').get(req.params.id);
  if (!venue) {
    return next(httpError(404, 'Erdvė nerasta.'));
  }

  if (req.body.publish === '1') {
    db.prepare('UPDATE venues SET is_published = 1 WHERE id = ?').run(venue.id);
    req.session.flash = { type: 'ok', text: `Erdvė „${venue.name}“ patvirtinta ir matoma kataloge.` };
  } else {
    db.prepare('UPDATE venues SET is_published = 0 WHERE id = ?').run(venue.id);
    req.session.flash = { type: 'ok', text: `Erdvė „${venue.name}“ paslėpta nuo katalogo.` };
  }
  res.redirect('/admin/venues');
});

module.exports = router;
