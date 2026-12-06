// Savininko rezervacijų ataskaita
const express = require('express');
const path = require('path');
const PDFDocument = require('pdfkit');
const db = require('../db');
const { requireRole, STATUS_LABELS, eur } = require('../middleware/common');
const router = express.Router();

router.use(requireRole('owner', 'admin'));


function getReport(ownerId) {
  const rows = db.prepare(`
    SELECT b.id, v.name AS venue_name, u.full_name AS customer_name,
           b.start_time, b.end_time, b.guests, b.total_price_cents, b.status
      FROM bookings b
      JOIN venues v ON v.id = b.venue_id
      JOIN users u ON u.id = b.customer_id
     WHERE v.owner_id = ?
     ORDER BY b.start_time DESC`).all(ownerId);

 
  let countedCount = 0;
  let totalCents = 0;
  for (const row of rows) {
    if (row.status === 'confirmed' || row.status === 'completed') {
      countedCount++;
      totalCents += row.total_price_cents;
    }
  }

  return {
    rows,
    countedCount,
    totalCents,
    generatedAt: new Date().toLocaleDateString('lt-LT')
  };
}

//  Ataskaita puslapyje 

router.get('/report', (req, res) => {
  const report = getReport(req.user.id);
  res.render('owner/report', {
    title: 'Rezervacijų ataskaita',
    rows: report.rows,
    countedCount: report.countedCount,
    totalCents: report.totalCents,
    generatedAt: report.generatedAt
  });
});

// Ataskaita PDF 


const FONT_REGULAR = path.join(__dirname, '..', 'assets', 'fonts', 'DejaVuSans.ttf');
const FONT_BOLD = path.join(__dirname, '..', 'assets', 'fonts', 'DejaVuSans-Bold.ttf');


const COLUMNS = [
  { title: 'Nr.', width: 40 },
  { title: 'Erdvė', width: 160 },
  { title: 'Klientas', width: 130 },
  { title: 'Pradžia', width: 100 },
  { title: 'Pabaiga', width: 100 },
  { title: 'Svečiai', width: 55 },
  { title: 'Statusas', width: 85 },
  { title: 'Suma', width: 90 }
];
const ROW_HEIGHT = 30;

function drawRow(doc, cells, y, isHeader) {
  if (isHeader) {
    doc.rect(40, y, 760, ROW_HEIGHT).fill('#EFE7DE');
    doc.fillColor('#000000').font('bold');
  } else {
    doc.font('regular');
  }
  doc.fontSize(9);

  let x = 40;
  for (let i = 0; i < COLUMNS.length; i++) {
    doc.text(cells[i], x + 4, y + 6, { width: COLUMNS[i].width - 8, height: ROW_HEIGHT - 6, ellipsis: true });
    x += COLUMNS[i].width;
  }
  doc.moveTo(40, y + ROW_HEIGHT).lineTo(800, y + ROW_HEIGHT).lineWidth(0.5).strokeColor('#BFB5AA').stroke();
}

router.get('/report.pdf', (req, res) => {
  const report = getReport(req.user.id);
  const fileName = 'rezervaciju-ataskaita-' + new Date().toISOString().slice(0, 10) + '.pdf';

  
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);


  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 40 });
  doc.registerFont('regular', FONT_REGULAR);
  doc.registerFont('bold', FONT_BOLD);
  doc.pipe(res);

  
  doc.font('bold').fontSize(18).text('Rezervacijų ataskaita', 40, 40);
  doc.font('regular').fontSize(10).fillColor('#57514E')
    .text(`Sugeneruota: ${report.generatedAt} · Savininkas: ${req.user.full_name}`);
  doc.fillColor('#000000');

  if (report.rows.length === 0) {
    doc.moveDown().fontSize(11).text('Jūsų erdvėms rezervacijų dar nėra.');
    doc.end();
    return;
  }


  let y = 100;
  drawRow(doc, COLUMNS.map((column) => column.title), y, true);
  y += ROW_HEIGHT;

  for (const row of report.rows) {
   
    if (y + ROW_HEIGHT > 555) {
      doc.addPage();
      y = 40;
      drawRow(doc, COLUMNS.map((column) => column.title), y, true);
      y += ROW_HEIGHT;
    }
    const cells = [
      String(row.id),
      row.venue_name,
      row.customer_name,
      row.start_time,
      row.end_time,
      String(row.guests),
      STATUS_LABELS[row.status] || row.status,
      eur(row.total_price_cents)
    ];
    drawRow(doc, cells, y, false);
    y += ROW_HEIGHT;
  }

 
  if (y + 110 > 555) {
    doc.addPage();
    y = 40;
  }
  doc.font('bold').fontSize(13).text('Suvestinė', 40, y + 20);
  doc.font('regular').fontSize(10);
  doc.text(`Rezervacijų iš viso: ${report.rows.length}`);
  doc.text(`Į pajamas įskaičiuota (patvirtintos ir įvykdytos): ${report.countedCount}`);
  doc.font('bold').text(`Bendros pajamos: ${eur(report.totalCents)}`);
  doc.font('regular').fontSize(8.5).fillColor('#57514E')
    .text('Skaičiavimas: sumuojama kiekvienos rezervacijos suma (8 val. × valandos kaina + 5 % aptarnavimo mokestis). ' +
      'Laukiančios, atmestos ir atšauktos rezervacijos neįskaičiuojamos.', { width: 760 });

  doc.end();
});

module.exports = router;
