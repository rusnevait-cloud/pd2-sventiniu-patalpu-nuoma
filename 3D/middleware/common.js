
const crypto = require('crypto');
const db = require('../db');


const STATUS_LABELS = {
  pending: 'Laukiama',
  confirmed: 'Patvirtinta',
  completed: 'Įvykdyta',
  rejected: 'Atmesta',
  cancelled: 'Atšaukta'
};


function eur(cents) {
  return (cents / 100).toFixed(2).replace('.', ',') + ' €';
}


function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}


function locals(req, res, next) {
  res.locals.currentUser = req.session.user || null;
  res.locals.eur = eur;
  res.locals.statusLabels = STATUS_LABELS;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash; 
  next();
}

// CSRF apsauga
function csrfProtection(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;

  if (req.method === 'GET') {
    return next();
  }

  let sentToken = '';
  if (req.body && req.body._csrf) {
    sentToken = String(req.body._csrf);
  } else if (req.is('multipart/form-data') && req.query._csrf) {
    sentToken = String(req.query._csrf);
  }

  if (sentToken !== req.session.csrfToken) {
    const error = httpError(403, 'Neteisingas arba pasibaigęs CSRF žetonas. Atnaujinkite puslapį ir bandykite dar kartą.');
    error.expose = true; 
    return next(error);
  }
  next();
}

function requireLogin(req, res, next) {
  let user = null;
  if (req.session.user) {
    user = db.prepare('SELECT id, full_name, role, is_active FROM users WHERE id = ?').get(req.session.user.id);
  }

  if (!user || !user.is_active) {
    req.session.user = null;
    req.session.flash = { type: 'error', text: 'Norėdami tęsti, prisijunkite.' };
    return res.redirect('/login');
  }

  req.user = user;
  next();
}

function requireRole(...roles) {
  function checkRole(req, res, next) {
    if (!roles.includes(req.user.role)) {
      return next(httpError(403, 'Neturite teisės pasiekti šio puslapio.'));
    }
    next();
  }
  return [requireLogin, checkRole];
}

module.exports = { STATUS_LABELS, eur, httpError, locals, csrfProtection, requireLogin, requireRole };
