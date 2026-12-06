
// Visų seed naudotojų slaptažodis: Slaptazodis123!
const bcrypt = require('bcryptjs');
const db = require('./index');

if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n > 0) {
  console.log('Duomenų bazėje jau yra duomenų. Naudokite "npm run reset", jei norite pradėti iš naujo.');
  process.exit(0);
}

const hash = bcrypt.hashSync('Slaptazodis123!', 12);
const cents = (eur) => Math.round(eur * 100);

const run = db.transaction(() => {
  const u = db.prepare('INSERT INTO users (id, full_name, email, password_hash, role, phone, is_active) VALUES (?,?,?,?,?,?,?)');
  u.run(1, 'Admin test',       'admin@venue.lt',    hash, 'admin',    '+37060000001', 1);
  u.run(2, 'Rasa Kazlauskienė', 'owner@venue.lt',    hash, 'owner',    '+37060000002', 1);
  u.run(3, 'Tomas Petrauskas',  'tomas@venue.lt',        hash, 'owner',    '+37060000003', 1);
  u.run(4, 'Jonas Jonaitis',    'customer@venue.lt', hash, 'customer', '+37060000004', 1);
  u.run(5, 'Ieva Stankutė',     'ieva@venue.lt',        hash, 'customer', '+37060000005', 1);
  u.run(6, 'Mantas Vaitkus',    'mantas@venue.lt',      hash, 'customer', '+37060000006', 1);

  const c = db.prepare('INSERT INTO categories (id, name, description) VALUES (?,?,?)');
  c.run(1, 'Vestuvės',       'Salės ir dvarai vestuvėms');
  c.run(2, 'Konferencijos',  'Konferencijų centrai ir susitikimų salės');
  c.run(3, 'Gimtadieniai',   'Mažesnės erdvės privatiems renginiams');
  c.run(4, 'Koncertai',      'Klubai ir scenos su garso įranga');

  const a = db.prepare('INSERT INTO amenities (id, name, icon) VALUES (?,?,?)');
  [[1,'Wi-Fi','wifi'],[2,'Parkavimas','car'],[3,'Virtuvė','utensils'],
   [4,'Scena','mic'],[5,'Garso sistema','speaker'],[6,'Projektorius','projector']].forEach(r => a.run(...r));

  const v = db.prepare(`INSERT INTO venues (id, owner_id, category_id, name, slug, city, capacity, price_per_hour_cents, is_published, description)
                        VALUES (?,?,?,?,?,?,?,?,1,?)`);
  v.run(1, 2, 1, 'Rotušės salė',                  'rotuses-sale',                'Kaunas',   150, cents(90),  'Elegantiška salė pačioje Kauno senamiesčio širdyje, vos kelios minutės pėsčiomis nuo Rotušės aikštės. Aukštos lubos, dideli langai ir šviesūs sienų tonai sukuria iškilmingą, bet jaukią atmosferą, tinkamą vestuvėms, jubiliejams ir kitoms svarbioms šventėms. Salėje telpa iki 150 svečių prie apvalių stalų, o šokių aikštelei ir muzikantams lieka pakankamai vietos. Šalia salės yra virtuvė, kurioje gali dirbti jūsų pasirinkta maitinimo komanda, todėl meniu galite sudaryti patys. Svečiams veikia nemokamas Wi-Fi, o automobilius galima palikti šalia esančioje aikštelėje. Galime padėti suderinti dekoracijas, apšvietimą ir renginio planą su jūsų koordinatoriumi. Salė nuomojama visai dienai, todėl laiko užtenka ir pasiruošimui, ir šventei be skubėjimo..');
  v.run(2, 2, 3, 'Nemuno terasa',                 'nemuno-terasa',               'Kaunas',   60,  cents(55),  'Atvira terasa pačiame Nemuno krante su vienu gražiausių saulėlydžio vaizdų Kaune. Ji puikiai tinka gimtadieniams, krikštynoms, draugų susitikimams ar mažesnėms vasaros šventėms iki 60 žmonių. Terasoje yra lauko baldai, girliandų apšvietimas vakarui ir uždengta dalis, kuri apsaugo nuo saulės ar nedidelio lietaus. Šalia yra virtuvė, kurioje galima paruošti užkandžius ar laikyti atsineštą maistą ir gėrimus, o svečiams veikia Wi-Fi. Vakarą galima pratęsti su gyva akustine muzika ar grojaraščiu per atsineštą kolonėlę. Rekomenduojame rezervuoti iš anksto, nes šiltuoju sezonu savaitgaliai užimami greičiausiai.');
  v.run(3, 3, 2, 'Konferencijų centras „Aušra“',  'konferenciju-centras-ausra',  'Vilnius',  200, cents(120), 'Modernus konferencijų centras Vilniuje, pritaikytas verslo renginiams, seminarams, mokymams ir produktų pristatymams iki 200 dalyvių. Pagrindinę salę galima išdėstyti teatro, klasės ar apskritojo stalo principu pagal jūsų renginio formatą. Salėje yra didelis ekranas, projektorius, mikrofonai ir greitas internetas, todėl pranešėjams nereikia vežtis savo technikos. Prie salės yra fojė registracijai ir kavos pertraukoms, o atskirą mažesnę patalpą galima naudoti darbui grupėmis. Centras lengvai pasiekiamas viešuoju transportu, šalia yra mokama automobilių stovėjimo aikštelė. Kainoje įskaičiuota techninė pagalba renginio metu, o maitinimą galime padėti suorganizuoti per partnerius.');
  v.run(4, 3, 4, 'Klubas „Garsas“',               'klubas-garsas',               'Vilnius',  300, cents(150), 'Erdvus klubas Vilniaus centre su profesionalia scena, koncertine garso sistema ir sceniniu apšvietimu. Jis skirtas koncertams, vakarėliams, įmonių šventėms ir išskirtiniams renginiams iki 300 žmonių. Scena tinka ir grupėms, ir DJ pasirodymams, o garso pultą valdo patyręs garso režisierius, todėl atlikėjams užtenka atvykti ir groti. Salėje yra baras, rūbinė ir atskira atlikėjų poilsio patalpa. Apšvietimą ir ekranus galima pritaikyti pagal jūsų renginio stilių ar įmonės spalvas. Klubas gerai izoliuotas, todėl renginys gali vykti iki vėlumos netrukdant aplinkiniams.');
  v.run(5, 3, 3, 'Kiemelis „Žolė“',               'kiemelis-zole',               'Klaipėda', 40,  cents(45),  'Jaukus žaliuojantis kiemelis Klaipėdos senamiestyje, kuris tinka gimtadieniams, vaikų šventėms, mergvakariams ar šeimos susibūrimams iki 40 žmonių. Kiemelį supa medžiai ir gėlynai, yra mediniai stalai su suolais, pavėsinė ir vakaro apšvietimas lemputėmis. Vaikams užtenka vietos žaidimams ant vejos, o suaugusieji gali ramiai pasėdėti pavėsyje. Galima atsinešti savo maistą ir gėrimus arba užsisakyti maitinimą iš netoliese esančių kavinių. Ramus kiemelis yra vos kelios minutės nuo Kurpių gatvės, todėl svečiai lengvai jį ras. Tai puikus pasirinkimas tiems, kas nori šventės gryname ore, bet ne gamtoje toli nuo miesto.');
  v.run(6, 2, 1, 'Dvaro svetainė „Pažaislis“',    'dvaro-svetaine-pazaislis',    'Kaunas',   100, cents(110), 'Istorinio dvaro svetainė netoli Kauno marių, sukurta romantiškoms vestuvėms ir prabangioms šventėms iki 100 svečių. Interjere dera senoviniai elementai (medinės grindys, aukštos lubos, kandeliabrai) ir patogumai šiuolaikiniam renginiui. Prie dvaro yra prižiūrėtas parkas, kuriame galima surengti ceremoniją po atviru dangumi ir nusifotografuoti. Svetainės salėje telpa ilgieji vaišių stalai, šokių aikštelė ir vieta muzikantams. Šalia yra kambarys jaunųjų pasiruošimui, o svečių automobiliams pakanka vietos dvaro teritorijoje. Padedame suderinti dekoratorius, fotografus ir maitinimą, kad šventės diena praeitų sklandžiai.');

  const va = db.prepare('INSERT INTO venue_amenities (venue_id, amenity_id) VALUES (?,?)');
  [[1,1],[1,2],[1,3],[2,1],[2,3]].forEach(r => va.run(...r));

  const img = db.prepare('INSERT INTO venue_images (venue_id, file_path, alt_text, is_main) VALUES (?,?,?,?)');
  img.run(1, '/seed-images/rotuses-sale-1.jpg',   'Rotušės salė', 1);
  img.run(1, '/seed-images/rotuses-sale-2.png', 'Salės scena', 0);
  img.run(1, '/seed-images/rotuses-sale-3.jpg', 'Salės scena ir stalai', 0);
  img.run(1, '/seed-images/rotuses-sale-4.jpg', 'Salės scena', 0);
  img.run(1, '/seed-images/rotuses-sale-5.jpg', 'Salės laiptai', 0);
  img.run(2, '/seed-images/nemuno-terasa.jpg',  'Terasa prie Nemuno', 1);
  img.run(2, '/seed-images/nemuno-terasa-2.jpg',  'Terasa prie Nemuno', 0);
  img.run(2, '/seed-images/nemuno-terasa-3.jpg',  'Terasa prie Nemuno', 0);
  img.run(2, '/seed-images/nemuno-terasa-4.jpg',  'Terasa prie Nemuno', 0);
  img.run(2, '/seed-images/nemuno-terasa-5.jpg',  'Terasa prie Nemuno', 0);
  img.run(3, '/seed-images/ausra-2.jpeg',          'Konferencijų salė', 1);
  img.run(3, '/seed-images/ausra-3.jpeg',          'Konferencijų salė', 0);
  img.run(3, '/seed-images/ausra-4.jpeg',          'Konferencijų salė', 0);
  img.run(3, '/seed-images/ausra-5.jpeg',          'Konferencijų salė', 0);
  img.run(3, '/seed-images/ausra-6.jpeg',          'Konferencijų salė', 0);
  img.run(4, '/seed-images/garsas-2.jpg',         'Klubo scena', 1);
  img.run(4, '/seed-images/garsas-3.jpg',         'Klubo scena', 0);
  img.run(4, '/seed-images/garsas-4.jpg',         'Klubo scena', 0);
  img.run(4, '/seed-images/garsas-5.jpg',         'Klubo scena', 0);
  img.run(4, '/seed-images/garsas-6.jpg',         'Klubo scena', 0);
  img.run(4, '/seed-images/garsas-7.jpg',         'Klubo scena', 0);
  img.run(5, '/seed-images/kiemelis-1.jpg',  'Kiemelis „Žolė“', 1);
  img.run(5, '/seed-images/kiemelis-2.jpg',  'Kiemelis „Žolė“', 0);
  img.run(5, '/seed-images/kiemelis-3.jpg',  'Kiemelis „Žolė“', 0);
  img.run(5, '/seed-images/kiemelis-4.jpg',  'Kiemelis „Žolė“', 0);
  img.run(5, '/seed-images/kiemelis-5.jpg',  'Kiemelis „Žolė“', 0);
  img.run(5, '/seed-images/kiemelis-6.jpg',  'Kiemelis „Žolė“', 0);
  img.run(5, '/seed-images/kiemelis-7.jpg',  'Kiemelis „Žolė“', 0);
  img.run(5, '/seed-images/kiemelis-8.jpg',  'Kiemelis „Žolė“', 0);
  img.run(5, '/seed-images/kiemelis-9.jpg',  'Kiemelis „Žolė“', 0);
  img.run(5, '/seed-images/kiemelis-10.jpg',  'Kiemelis „Žolė“', 0);
  img.run(6, '/seed-images/pazaislis-1.jpg',      'Dvaro svetainė „Pažaislis“', 1);
  img.run(6, '/seed-images/pazaislis-2.jpg',      'Dvaro svetainė „Pažaislis“', 0);
  img.run(6, '/seed-images/pazaislis-3.jpg',      'Dvaro svetainė „Pažaislis“', 0);
  img.run(6, '/seed-images/pazaislis-4.jpg',      'Dvaro svetainė „Pažaislis“', 0);
  img.run(6, '/seed-images/pazaislis-5.jpg',      'Dvaro svetainė „Pažaislis“', 0);
  img.run(6, '/seed-images/pazaislis-6.jpg',      'Dvaro svetainė „Pažaislis“', 0);
  img.run(6, '/seed-images/pazaislis-7.jpg',      'Dvaro svetainė „Pažaislis“', 0);

 
  const b = db.prepare(`INSERT INTO bookings (id, venue_id, customer_id, start_time, end_time, guests,
                         price_snapshot_cents, service_fee_cents, total_price_cents, status) VALUES (?,?,?,?,?,?,?,?,?,?)`);
  b.run(1, 1, 4, '2026-12-05 14:00', '2026-12-05 18:00', 80,  9000,  1800, 37800,  'pending');
  b.run(2, 3, 5, '2026-11-20 09:00', '2026-11-20 17:00', 120, 12000, 4800, 100800, 'confirmed');
  b.run(3, 5, 6, '2026-09-10 15:00', '2026-09-10 20:00', 30,  4500,  1125, 23625,  'completed');
  b.run(4, 2, 4, '2026-08-15 18:00', '2026-08-15 23:00', 50,  5500,  1375, 28875,  'completed');
  b.run(5, 6, 4, '2026-07-01 12:00', '2026-07-01 16:00', 70,  11000, 2200, 46200,  'completed');

  const bl = db.prepare('INSERT INTO availability_blocks (venue_id, start_time, end_time, reason) VALUES (?,?,?,?)');
  bl.run(1, '2026-12-12 00:00', '2026-12-14 00:00', 'Remontas');
  bl.run(6, '2026-11-24 08:00', '2026-11-24 18:00', 'Privatus renginys');

  const r = db.prepare('INSERT INTO reviews (booking_id, venue_id, customer_id, rating, comment, is_hidden) VALUES (?,?,?,?,?,?)');
  r.run(3, 5, 6, 5, 'Jauku, tvarkinga, puikus šeimininkas.', 0);
  r.run(4, 2, 4, 4, 'Graži terasa, tik trūko daugiau šviesos vakare.', 1);
  r.run(5, 6, 4, 5, 'Nuostabi vieta vestuvėms, viskas pavyko.', 0);
});

run();
console.log('. Prisijungimai (slaptažodis Slaptazodis123!): admin@venue.lt, owner@venue.lt, customer@venue.lt');
