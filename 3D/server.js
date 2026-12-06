// Pagrindinis serverio failas
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const path = require('path');
const crypto = require('crypto');
require('./db'); 

const { locals, csrfProtection } = require('./middleware/common');

const app = express();
const isProduction = process.env.NODE_ENV === 'production';

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');
if (isProduction) {
  app.set('trust proxy', 1);
}

app.use(helmet()); 
app.use(express.urlencoded({ extended: false, limit: '20kb' })); 
app.use(express.static(path.join(__dirname, 'public'))); 


let sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
  sessionSecret = crypto.randomBytes(32).toString('hex');
  console.warn('[įspėjimas] SESSION_SECRET nenustatytas – sugeneruotas laikinas (sesijos dings po perkrovimo).');
}

app.use(session({
  name: 'vb.sid',
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,            
    sameSite: 'lax',           
    secure: isProduction,      
    maxAge: 2 * 60 * 60 * 1000 
  }
}));


app.use((req, res, next) => {
  const started = Date.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - started}ms`);
  });
  next();
});

app.use(locals);
app.use(csrfProtection);

// Maršrutai
app.use('/', require('./routes/auth'));
app.use('/', require('./routes/venues'));
app.use('/', require('./routes/bookings'));
// review
app.use('/', require('./routes/reviews').router);
app.use('/owner/venues', require('./routes/owner'));
app.use('/owner/venues', require('./routes/photos').router);
app.use('/owner/venues', require('./routes/report'));
app.use('/admin', require('./routes/admin'));

app.use((req, res) => {
  res.status(404).render('error', { title: 'Klaida 404', status: 404, message: 'Puslapis nerastas.' });
});

// Klaidų puslapis
app.use((err, req, res, next) => {
  const status = err.status || 500;
  let message;
  if (status >= 500) {
    console.error(`[klaida] ${req.method} ${req.path}:`, err.stack || err.message);
    message = 'Įvyko serverio klaida. Bandykite vėliau.';
  } else if (err.expose) {
    message = err.message;
  } else if (status === 403) {
    message = 'Neturite teisės pasiekti šio puslapio.';
  } else if (status === 404) {
    message = 'Puslapis nerastas.';
  } else {
    message = 'Neteisinga užklausa.';
  }
  res.status(status).render('error', { title: `Klaida ${status}`, status, message });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`VenueBook veikia: http://localhost:${port}`));
