// Vieša dalis
const express = require('express');
const db = require('../db');
const { httpError } = require('../middleware/common');
const router = express.Router();

//  Pradžia 

router.get('/', (req, res) => {
  res.render('home', { title: 'VenueBook' });
});

//  Erdvių katalogas su filtru 
router.get('/venues', (req, res) => {
  
  const category = parseInt(req.query.category, 10);
  const minCapacity = parseInt(req.query.min_capacity, 10);
  const filters = {
    q: String(req.query.q || '').trim().slice(0, 60),
    city: String(req.query.city || '').trim().slice(0, 60),
    category: category > 0 ? category : '',
    min_capacity: minCapacity > 0 ? minCapacity : ''
  };


  const conditions = ['v.is_published = 1'];
  const params = [];
  if (filters.q) {
    conditions.push('v.name LIKE ?');
    params.push('%' + filters.q + '%');
  }
  if (filters.city) {
    conditions.push('v.city = ?');
    params.push(filters.city);
  }
  if (filters.category) {
    conditions.push('v.category_id = ?');
    params.push(filters.category);
  }
  if (filters.min_capacity) {
    conditions.push('v.capacity >= ?');
    params.push(filters.min_capacity);
  }

  
  const venues = db.prepare(`
    SELECT v.id, v.name, v.city, v.capacity, v.price_per_hour_cents,
           c.name AS category_name,
           img.file_path AS image_path,
           img.alt_text AS image_alt,
           (SELECT AVG(rating) FROM reviews WHERE venue_id = v.id AND is_hidden = 0) AS avg_rating,
           (SELECT COUNT(*) FROM reviews WHERE venue_id = v.id AND is_hidden = 0) AS review_count
      FROM venues v
      JOIN categories c ON c.id = v.category_id
      LEFT JOIN venue_images img ON img.venue_id = v.id AND img.is_main = 1
     WHERE ${conditions.join(' AND ')}
     ORDER BY v.name`).all(...params);

  res.render('venues', {
    title: 'Erdvės',
    venues,
    filters,
    categories: db.prepare('SELECT id, name FROM categories ORDER BY name').all(),
    cities: db.prepare('SELECT DISTINCT city FROM venues WHERE is_published = 1 ORDER BY city').all()
  });
});

//  Erdvės puslapis 

function loadPublicVenue(req, res, next) {
  const venue = db.prepare(`
    SELECT v.*, c.name AS category_name, u.full_name AS owner_name
      FROM venues v
      JOIN categories c ON c.id = v.category_id
      JOIN users u ON u.id = v.owner_id
     WHERE v.id = ?`).get(req.params.id);

  const me = req.session.user;
  const isOwner = venue && me && me.id === venue.owner_id;
  if (!venue || (!venue.is_published && !isOwner)) {
    return next(httpError(404, 'Erdvė nerasta.'));
  }

  req.venue = venue;

  req.images = db.prepare('SELECT file_path, alt_text FROM venue_images WHERE venue_id = ? ORDER BY is_main DESC, id').all(venue.id);
  next();
}

router.get('/venues/:id(\\d+)', loadPublicVenue, (req, res) => {
  const venue = req.venue;
  const amenities = db.prepare(`
    SELECT a.name FROM amenities a
      JOIN venue_amenities va ON va.amenity_id = a.id
     WHERE va.venue_id = ? ORDER BY a.name`).all(venue.id);
  const reviews = db.prepare(`
    SELECT r.rating, r.comment, u.full_name FROM reviews r
      JOIN users u ON u.id = r.customer_id
     WHERE r.venue_id = ? AND r.is_hidden = 0
     ORDER BY r.created_at DESC`).all(venue.id);

  res.render('venue-detail', { title: venue.name, venue, images: req.images, amenities, reviews });
});

router.get('/venues/:id(\\d+)/photos', loadPublicVenue, (req, res) => {
  res.render('venue-photos', { title: `${req.venue.name} – nuotraukos`, venue: req.venue, images: req.images });
});


router.get('/venues/:id(\\d+)/photos/:number(\\d+)', loadPublicVenue, (req, res, next) => {
  const images = req.images;
  const number = Number(req.params.number); 
  if (number < 1 || number > images.length) {
    return next(httpError(404, 'Nuotrauka nerasta.'));
  }


  let previousNumber = number - 1;
  if (previousNumber < 1) {
    previousNumber = images.length;
  }
  let nextNumber = number + 1;
  if (nextNumber > images.length) {
    nextNumber = 1;
  }

  res.render('venue-photo', {
    title: `${req.venue.name} – nuotrauka ${number}`,
    venue: req.venue,
    image: images[number - 1],
    number,
    total: images.length,
    previousNumber,
    nextNumber
  });
});

module.exports = router;
