// Erdvių nuotraukos
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const db = require('../db');
const { requireRole } = require('../middleware/common');
const { loadOwnVenue } = require('../middleware/owner-venue');
const router = express.Router();

router.use(requireRole('owner', 'admin'));

const MAX_IMAGES = 20;                     
const MAX_FILE_SIZE = 5 * 1024 * 1024;    
const UPLOAD_FOLDER = path.join(__dirname, '..', 'public', 'uploads', 'venues');
fs.mkdirSync(UPLOAD_FOLDER, { recursive: true });


const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 10 }
});

//  Pagalbinės funkcijos

function getVenueImages(venueId) {
  return db.prepare('SELECT id, file_path, alt_text, is_main FROM venue_images WHERE venue_id = ? ORDER BY is_main DESC, id').all(venueId);
}


function getImageExtension(buffer) {
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    return '.jpg';
  }
  if (buffer.toString('hex', 0, 8) === '89504e470d0a1a0a') {
    return '.png';
  }
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return '.webp';
  }
  return null;
}


function deletePhotoFile(filePath) {
  if (filePath.startsWith('/uploads/venues/')) {
    fs.rmSync(path.join(UPLOAD_FOLDER, path.basename(filePath)), { force: true });
  }
}

function deleteAllPhotoFiles(venueId) {
  for (const image of getVenueImages(venueId)) {
    deletePhotoFile(image.file_path);
  }
}

function backToPhotos(res, venueId) {
  res.redirect(`/owner/venues/${venueId}/edit#nuotraukos`);
}

// Įkėlimas 
router.post('/:id(\\d+)/images', loadOwnVenue, (req, res) => {
  const venue = req.venue;

  upload.array('photos', 10)(req, res, (uploadError) => {
    function fail(text) {
      req.session.flash = { type: 'error', text };
      backToPhotos(res, venue.id);
    }

    if (uploadError) {
      if (uploadError.code === 'LIMIT_FILE_SIZE') {
        return fail('Nuotrauka per didelė (daugiausia 5 MB).');
      }
      return fail('Vienu kartu galima įkelti iki 10 nuotraukų.');
    }

    const files = req.files || [];
    if (files.length === 0) {
      return fail('Pasirinkite bent vieną JPG, PNG arba WEBP nuotrauką.');
    }

    const currentCount = getVenueImages(venue.id).length;
    if (currentCount + files.length > MAX_IMAGES) {
      return fail(`Vienai erdvei galima turėti iki ${MAX_IMAGES} nuotraukų (dabar yra ${currentCount}).`);
    }

    
    const extensions = [];
    for (const file of files) {
      const extension = getImageExtension(file.buffer);
      if (!extension) {
        return fail('Bent vienas failas nėra tinkama JPG, PNG ar WEBP nuotrauka.');
      }
      extensions.push(extension);
    }

    
    const hasMain = db.prepare('SELECT 1 FROM venue_images WHERE venue_id = ? AND is_main = 1').get(venue.id);
    const insert = db.prepare('INSERT INTO venue_images (venue_id, file_path, alt_text, is_main) VALUES (?, ?, ?, ?)');

    files.forEach((file, index) => {
      
      const fileName = crypto.randomBytes(16).toString('hex') + extensions[index];
      fs.writeFileSync(path.join(UPLOAD_FOLDER, fileName), file.buffer);

      const isMain = !hasMain && index === 0 ? 1 : 0;
      insert.run(venue.id, '/uploads/venues/' + fileName, venue.name, isMain);
    });

    req.session.flash = { type: 'ok', text: `Įkelta nuotraukų: ${files.length}.` };
    backToPhotos(res, venue.id);
  });
});

// Pagrindinė nuotrauka 

router.post('/:id(\\d+)/images/:imageId(\\d+)/main', loadOwnVenue, (req, res) => {
  const venueId = req.venue.id;
  const image = db.prepare('SELECT id FROM venue_images WHERE id = ? AND venue_id = ?').get(req.params.imageId, venueId);
  if (image) {
    db.prepare('UPDATE venue_images SET is_main = 0 WHERE venue_id = ?').run(venueId);
    db.prepare('UPDATE venue_images SET is_main = 1 WHERE id = ?').run(image.id);
    req.session.flash = { type: 'ok', text: 'Pagrindinė nuotrauka pakeista.' };
  }
  backToPhotos(res, venueId);
});

// Šalinimas 

router.post('/:id(\\d+)/images/:imageId(\\d+)/delete', loadOwnVenue, (req, res) => {
  const venueId = req.venue.id;
  const image = db.prepare('SELECT id, file_path, is_main FROM venue_images WHERE id = ? AND venue_id = ?').get(req.params.imageId, venueId);
  if (image) {
    db.prepare('DELETE FROM venue_images WHERE id = ?').run(image.id);
    deletePhotoFile(image.file_path);

    
    if (image.is_main) {
      const first = db.prepare('SELECT id FROM venue_images WHERE venue_id = ? ORDER BY id LIMIT 1').get(venueId);
      if (first) {
        db.prepare('UPDATE venue_images SET is_main = 1 WHERE id = ?').run(first.id);
      }
    }
    req.session.flash = { type: 'ok', text: 'Nuotrauka pašalinta.' };
  }
  backToPhotos(res, venueId);
});

module.exports = { router, getVenueImages, deleteAllPhotoFiles, MAX_IMAGES };
