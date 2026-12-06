# VenueBook – šventinių patalpų nuoma

Stack: Node.js, Express, SQLite (better-sqlite3), EJS šablonai, bcryptjs, express-session, helmet, multer (nuotraukų įkėlimas), pdfkit (PDF ataskaita).

## Paleidimas
    npm install
    npm run seed        # sukuria data.sqlite su pradiniais duomenimis
    npm start           # http://localhost:3000

Testiniai naudotojai (slaptažodis `Slaptazodis123!`):
`admin@venue.lt`, `owner@venue.lt`, `tomas@venue.lt` (savininkai), `customer@venue.lt`.
Produkcijoje nustatykite `SESSION_SECRET=...` ir `NODE_ENV=production` (įjungia `secure` slapuką, reikia HTTPS).

## Failų struktūra

| Failas | Ką daro |
|---|---|
| `server.js` | Express nustatymai, sesijos, saugumo antraštės, maršrutų prijungimas, 404 ir klaidų puslapis |
| `db/index.js`, `db/schema.sql`, `db/seed.js` | Duomenų bazės prisijungimas, lentelės, pradiniai duomenys |
| `middleware/common.js` | Bendros funkcijos: `eur()`, būsenų pavadinimai, CSRF apsauga, `requireLogin`, `requireRole` |
| `middleware/owner-venue.js` | `loadOwnVenue` – patikrina, ar erdvė priklauso prisijungusiam savininkui |
| `middleware/login-limiter.js` | Prisijungimo bandymų limitas (5 klaidos → 15 min. blokavimas) |
| `routes/auth.js` | Registracija, prisijungimas, atsijungimas |
| `routes/venues.js` | Pradžia, erdvių katalogas su filtru, erdvės puslapis, nuotraukų galerija |
| `routes/bookings.js` | Kliento rezervacijos (forma, užimtos datos, atšaukimas) ir savininko „Gautos rezervacijos“ |
| `routes/owner.js` | Savininko erdvių CRUD (sąrašas, kūrimas, redagavimas, šalinimas) |
| `routes/photos.js` | Erdvės nuotraukų įkėlimas, pagrindinė nuotrauka, šalinimas |
| `routes/report.js` | Rezervacijų ataskaita puslapyje ir PDF failas |
| `routes/admin.js` | Administratorius: naudotojai, erdvių patvirtinimas |
| `data/lt-cities.js` | Lietuvos miestų sąrašas erdvės formai |
| `public/js/booking-calendar.js` | Rezervacijos kalendorius (užimtos dienos pilkos) |
| `public/js/guest-stepper.js` | Svečių skaičiaus „−“ / „+“ mygtukai |
| `public/js/gallery.js` | Erdvės puslapio galerijos rodyklės ir miniatiūros |
| `public/css/site.css` | Visi stiliai (suskirstyti skyriais) |
| `views/` | EJS šablonai (HTML puslapiai) |

## Reikalavimai ir kur jie įgyvendinti
| Reikalavimas | Kur |
|---|---|
| 9 susietos lentelės, PK/FK, CHECK, UNIQUE, NOT NULL | `db/schema.sql` |
| 1:N ryšiai | users→venues, categories→venues, venues→bookings, bookings→reviews |
| M:N ryšys | venues↔amenities (`venue_amenities`) |
| Pagrindinis CRUD (venues) | `routes/owner.js`, `/owner/venues` |
| Registracija / prisijungimas / atsijungimas | `routes/auth.js` |
| bcrypt (cost 12), sesijos ID regeneravimas, httpOnly+sameSite slapukas | `routes/auth.js`, `server.js` |
| Prisijungimo bandymų limitas | `middleware/login-limiter.js` |
| Rolės (owner/customer/admin) + savininko taisyklė | `requireRole`, `loadOwnVenue` |
| CSRF žetonai visose POST formose | `middleware/common.js` |
| Parametrizuotos užklausos (SQL injection) | visur `?` parametrai |
| XSS: išvesties koduotė | EJS `<%= %>` |
| Serverio validacija, klaidos prie laukų, įvesties išsaugojimas | `validateVenue()`, `validateBooking()`, registracija |
| Post/Redirect/Get, flash pranešimai | visi POST keliai |
| Šalinimas su patvirtinimo puslapiu | `/owner/venues/:id/delete`, `/admin/users/:id/delete` |
| Select/checkbox vietoje FK ID įvedimo | `views/owner/venue-form.ejs` |
| Kombinuotas filtras (4 kriterijai) | `/venues` |
| Skaičiavimas: vidutinis įvertinimas, ataskaitos pajamos | `/venues` (AVG), `routes/report.js` |
| Ataskaita PDF | `/owner/venues/report.pdf` |
| Nuotraukų įkėlimas ir galerija | `routes/photos.js`, `/venues/:id/photos` |

## Nuorodų vientisumo taisyklės
- `bookings.venue_id`, `venues.owner_id`, `venues.category_id` → **RESTRICT**: negalima ištrinti erdvės, turinčios rezervacijų (išsaugoma istorija); aplikacija rodo suprantamą pranešimą.
- `venue_amenities`, `venue_images`, `availability_blocks` → **CASCADE**: priklauso tik erdvei, be jos neturi prasmės.
- `PRAGMA foreign_keys = ON` įjungiama `db/index.js` (SQLite pagal nutylėjimą jų netikrina).

## Sąmoninga denormalizacija
`bookings.price_snapshot_cents`, `service_fee_cents`, `total_price_cents` – kad vėlesnis kainos pakeitimas nepakeistų jau sudarytos rezervacijos sumos.
Pinigai saugomi centais (INTEGER), kad nebūtų slankiojo kablelio klaidų.

## Pastabos
- `db/seed.js` nurodo nuotrauką `/seed-images/rotuses-sale-2.jpg`, kurios nėra `public/seed-images/` aplanke – įdėkite failą arba ištrinkite nuotrauką per erdvės redagavimą.
- Sesijos laikomos serverio atmintyje (MemoryStore) – perkrovus serverį visi atjungiami.
