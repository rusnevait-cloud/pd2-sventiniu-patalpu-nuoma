# VenueBook: švenčių patalpų nuomos sistema

PD2 projektas: web aplikacija su integruota duomenų baze (VU Kauno fakultetas, 2026).

Svetainė, kurioje klientai ieško ir rezervuoja šventėms bei renginiams skirtas erdves, savininkai skelbia ir valdo savo erdves, o administratorius jas tvirtina ir prižiūri naudotojus.

## Komanda ir atsakomybės

| Narys | Atsakomybė |
|---|---|
| Rusnė Vaitekūnaitė | Naudotojo sąsaja (EJS šablonai, CSS, prisitaikymas, spausdinimo ataskaita), testų matrica, validavimas, dokumentacija |
| Tumas Gaidamavičius | Duomenų bazė, serverio logika, autentifikavimas, saugumas |

Kontaktai: [PAPILDYTI: el. paštas]

## Technologijos

| Dalis | Technologija |
|---|---|
| Serveris | Node.js v24.13.1, Express |
| Šablonai | EJS (HTML), vienas išorinis CSS failas |
| Duomenų bazė | SQLite (better-sqlite3) |
| Saugumas | bcryptjs, express-session, helmet |
| Versijų valdymas | Git, GitHub |

Visų paketų versijos yra `3D/package.json`. [PAPILDYTI: pakeisti, jei naudojate kitas versijas.]

## Diegimas ir paleidimas (lokaliai)

Reikia įdiegto Node.js. Projekto aplanke:

```bash
cd 3D
npm install
npm run seed
npm start
```

Atidarykite http://localhost:3000.

- `npm run seed` įkelia demonstracinius duomenis (jei duomenų bazėje jau yra duomenų, nieko nekeičia).
- `npm run reset` išvalo duomenų bazę, po jo vėl paleiskite `npm run seed`.
- Duomenų bazės failas (`data.sqlite`) sukuriamas automatiškai ir į Git nededamas.
- Konfigūracija: pasirinktinai aplinkos kintamieji `PORT` ir `SESSION_SECRET`. Jei `SESSION_SECRET` nenurodytas, sugeneruojamas laikinas (sesijos dingsta perkrovus serverį).

Universiteto prieglobos nenaudojame, programa demonstruojama lokaliai (localhost).

## Demonstracinės paskyros

Slaptažodis visoms: `Slaptazodis123!`

| Vaidmuo | El. paštas |
|---|---|
| Administratorius | admin@venue.lt |
| Savininkas | owner@venue.lt (taip pat tomas@venue.lt) |
| Klientas | customer@venue.lt (taip pat ieva@venue.lt, mantas@venue.lt) |

- Slaptažodis: *Slaptazodis123!*/
- Tai tik demonstraciniai duomenys, tikri slaptažodžiai nenaudojami.

## Pagrindinės funkcijos

- Erdvių katalogas su paieška ir filtrais (pavadinimas, miestas, kategorija, minimali talpa), erdvės puslapis
- Registracija, prisijungimas, atsijungimas
- Erdvių CRUD (savininkas): kūrimas, redagavimas, šalinimas su patvirtinimu
- Rezervacijos užklausa (data ir svečių skaičius), jos atšaukimas, savininko patvirtinimas ar atmetimas
- Kainos skaičiavimas (8 val. × valandos kaina + 5 % aptarnavimo mokestis)
- Savininko pajamų ataskaita spausdinimui / PDF (`/owner/venues/report`)
- Administratoriaus erdvių patvirtinimas ir naudotojų peržiūra

## Prieigos teisių lygiai

| Vaidmuo | Prieiga |
|---|---|
| Svečias | Katalogas, erdvės puslapis, registracija, prisijungimas |
| Klientas | Rezervacijos kūrimas, „Mano rezervacijos“ |
| Savininkas | Savo erdvės, gautos rezervacijos, ataskaita (tik savo duomenys) |
| Administratorius | Visos erdvės, naudotojai, erdvių patvirtinimas |

## Testavimas

Testuota rankiniu būdu pagal testų matricą (`docs/`), apimančią sėkmingus scenarijus, netinkamą įvestį ir neleistiną prieigą. Automatizuotų testų komandų nėra.

## Žinomi apribojimai

- Nuotraukos pridedamos per pradinius duomenis, per formą neįkeliamos
- Rezervacija yra vienos dienos užklausa (be valandų pasirinkimo)
- Neįgyvendinti atsiliepimai, profilis, užimtumo blokavimas, kategorijų valdymas per sąsają

## Trečiųjų šalių ištekliai ir paketai

- Paketai: express, ejs, better-sqlite3, bcryptjs, express-session, helmet (MIT / panašios atviros licencijos)
- Šriftas: DM Sans (Google Fonts, Open Font License)
-Nuotraukos

## Dirbtinio intelekto pagalba

Dirbtinio intelekto deklaravimas: generatyvinis DI (Claude) buvo naudotas kaip mokymosi pagalba: užduoties reikalavimų paaiškinimui, darbo plano sudarymui, klaidų paieškai bei rezervacijos ir ataskaitos maršrutų parengimui ar kitoms koncultacijoms. Visi pateikti atsakymai peržiūrėti, ištestuoti ir pritaikyti pačių autorių.