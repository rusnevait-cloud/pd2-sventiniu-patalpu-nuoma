
const db = require('../db');
const { httpError } = require('./common');


function setBackUrl(req, res, next) {
  if (req.user.role === 'admin') {
    res.locals.backUrl = '/admin/venues';
  } else {
    res.locals.backUrl = '/owner/venues';
  }
  next();
}

function loadOwnVenue(req, res, next) {
  const venue = db.prepare('SELECT * FROM venues WHERE id = ?').get(req.params.id);
  if (!venue) {
    return next(httpError(404, 'Erdvė nerasta.'));
  }
  if (req.user.role !== 'admin' && venue.owner_id !== req.user.id) {
    const error = httpError(403, 'Tai ne jūsų erdvė.');
    error.expose = true;
    return next(error);
  }
  req.venue = venue;
  next();
}

module.exports = { setBackUrl, loadOwnVenue };
