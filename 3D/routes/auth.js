// Registracija, prisijungimas ir atsijungimas
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const limiter = require('../middleware/login-limiter');
const router = express.Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9 ]{6,20}$/;


const DUMMY_HASH = bcrypt.hashSync('dummy-password', 12);

// Registracija 

router.get('/register', (req, res) => {
  res.render('register', { title: 'Registracija', errors: {}, values: {} });
});

router.post('/register', async (req, res, next) => {
  try {
    const values = {
      full_name: String(req.body.full_name || '').trim(),
      email: String(req.body.email || '').trim().toLowerCase(),
      phone: String(req.body.phone || '').trim(),
      role: String(req.body.role || 'customer')
    };
    const password = String(req.body.password || '');
    const passwordConfirm = String(req.body.password_confirm || '');

    const errors = {};
    if (values.full_name.length < 2 || values.full_name.length > 100) {
      errors.full_name = 'Vardas turi būti 2–100 simbolių.';
    }
    if (!EMAIL_PATTERN.test(values.email) || values.email.length > 254) {
      errors.email = 'Įveskite teisingą el. pašto adresą.';
    } else if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(values.email)) {
      errors.email = 'Šis el. paštas jau užregistruotas.';
    }
    if (values.phone && !PHONE_PATTERN.test(values.phone)) {
      errors.phone = 'Telefonas: 6–20 skaitmenų, galimas + ir tarpai.';
    }
    
    if (values.role !== 'customer' && values.role !== 'owner') {
      errors.role = 'Pasirinkite rolę iš sąrašo.';
    }
    if (password.length < 10 || password.length > 128) {
      errors.password = 'Slaptažodis turi būti 10–128 simbolių.';
    }
    if (password !== passwordConfirm) {
      errors.password_confirm = 'Slaptažodžiai nesutampa.';
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).render('register', { title: 'Registracija', errors, values });
    }

    
    const passwordHash = await bcrypt.hash(password, 12);
    db.prepare('INSERT INTO users (full_name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)')
      .run(values.full_name, values.email, passwordHash, values.role, values.phone || null);

    req.session.flash = { type: 'ok', text: 'Registracija sėkminga. Dabar galite prisijungti.' };
    res.redirect('/login');
  } catch (err) {
    next(err);
  }
});

//  Prisijungimas 

router.get('/login', (req, res) => {
  res.render('login', { title: 'Prisijungimas', error: null, email: '' });
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

   
    const wait = limiter.minutesLeft(req.ip, email);
    if (wait > 0) {
      return res.status(429).render('login', {
        title: 'Prisijungimas',
        error: `Per daug nesėkmingų bandymų prisijungti. Bandykite dar kartą po ${wait} min.`,
        email
      });
    }

    const user = db.prepare('SELECT id, full_name, password_hash, role, is_active FROM users WHERE email = ?').get(email);
    const hashToCheck = user ? user.password_hash : DUMMY_HASH;
    const passwordOk = await bcrypt.compare(password, hashToCheck);

    if (!user || !passwordOk || !user.is_active) {
      limiter.addFailure(req.ip, email);
      return res.status(401).render('login', { title: 'Prisijungimas', error: 'Neteisingas el. paštas arba slaptažodis.', email });
    }

    limiter.clearFailures(req.ip, email);

    
    req.session.regenerate((err) => {
      if (err) {
        return next(err);
      }
      req.session.user = { id: user.id, name: user.full_name, role: user.role };
      req.session.flash = { type: 'ok', text: `Sveiki, ${user.full_name}!` };

      if (user.role === 'owner') {
        res.redirect('/owner/venues');
      } else if (user.role === 'admin') {
        res.redirect('/admin');
      } else {
        res.redirect('/');
      }
    });
  } catch (err) {
    next(err);
  }
});

// Atsijungimas 

router.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) {
      return next(err);
    }
    res.clearCookie('vb.sid');
    res.redirect('/');
  });
});

module.exports = router;
