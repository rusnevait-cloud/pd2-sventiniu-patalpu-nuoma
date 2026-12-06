// review
const express = require('express');
const db = require('../db');
const { requireRole, httpError } = require('../middleware/common');
const router = express.Router();

function today() {
  return new Date().toISOString().slice(0, 10);
}

function canReview(booking) {
  const statusOk = booking.status === 'confirmed' || booking.status === 'completed';
  const dateOk = booking.start_time.slice(0, 10) < today();
  return statusOk && dateOk && booking.review_count === 0;
}

function loadBookingForReview(req, res, next) {
  const booking = db.prepare(`
    SELECT b.id, b.venue_id, b.start_time, b.status, v.name AS venue_name,
           (SELECT COUNT(*) FROM reviews r WHERE r.booking_id = b.id) AS review_count
      FROM bookings b
      JOIN venues v ON v.id = b.venue_id
     WHERE b.id = ? AND b.customer_id = ?`).get(req.params.id, req.user.id);

  if (!booking) {
    return next(httpError(404, 'Rezervacija nerasta.'));
  }
  if (!canReview(booking)) {
    req.session.flash = { type: 'error', text: 'Atsiliepimą galima parašyti tik vieną kartą ir tik po įvykusios patvirtintos rezervacijos.' };
    return res.redirect('/my/bookings');
  }
  req.booking = booking;
  next();
}

function validateReview(body) {
  const values = {
    rating: String(body.rating || '').trim(),
    comment: String(body.comment || '').trim()
  };
  const errors = {};

  const rating = Number(values.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    errors.rating = 'Pasirinkite įvertinimą nuo 1 iki 5.';
  }
  if (values.comment.length < 3 || values.comment.length > 1000) {
    errors.comment = 'Komentaras turi būti 3–1000 simbolių.';
  }
  return { errors, values };
}

function showReviewForm(res, booking, errors, values) {
  res.render('reviews/form', { title: 'Atsiliepimas', booking, errors, values });
}

router.get('/my/bookings/:id(\\d+)/review', requireRole('customer'), loadBookingForReview, (req, res) => {
  showReviewForm(res, req.booking, {}, { rating: '', comment: '' });
});

router.post('/my/bookings/:id(\\d+)/review', requireRole('customer'), loadBookingForReview, (req, res) => {
  const booking = req.booking;
  const { errors, values } = validateReview(req.body);

  if (Object.keys(errors).length > 0) {
    res.status(400);
    return showReviewForm(res, booking, errors, values);
  }

  db.prepare('INSERT INTO reviews (booking_id, venue_id, customer_id, rating, comment) VALUES (?, ?, ?, ?, ?)')
    .run(booking.id, booking.venue_id, req.user.id, Number(values.rating), values.comment);

  req.session.flash = { type: 'ok', text: 'Ačiū! Jūsų atsiliepimas paskelbtas.' };
  res.redirect(`/venues/${booking.venue_id}`);
});

module.exports = { router, canReview };
