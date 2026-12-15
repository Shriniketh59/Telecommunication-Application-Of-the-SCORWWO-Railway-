const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const NAVY = '#10264b';
const RED = '#c8102e';
const INK = '#1e293b';
const MUTED = '#64748b';
const LINE = '#cbd5e1';
const TINT = '#eef3fb';
const MARGIN = 42;
const LOGO = 58;
const FOOTER = 46;

const asset = (name) => path.join(__dirname, '../../assets', name);
const LOGOS = { left: asset('indian-railways-logo.png'), right: asset('scorwwo-logo.png') };

// The built-in PDF fonts only have Latin letters. For Hindi or Telugu text we use a font from
// the computer: PDF_INDIC_FONT (a .ttf that has both), else Nirmala UI, which Windows includes.
const INDIC = [
  [process.env.PDF_INDIC_FONT],
  ['C:/Windows/Fonts/Nirmala.ttc', 'NirmalaUI'],
].find(([file]) => file && fs.existsSync(file));
const NOT_LATIN = /[^\u0000-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac]/;

const dateTime = (d) =>
  `${new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(new Date(d))} IST`;
const statusLabel = (s) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');

/** Picks a font that can draw `text`; returns the text to print. */
function useFont(doc, text, bold = false) {
  const value = String(text ?? '').replace(/\r/g, '').replace(/\t/g, ' ');
  if (NOT_LATIN.test(value) && INDIC) {
    doc.font(...INDIC);
    return value;
  }
  doc.font(bold ? 'Helvetica-Bold' : 'Helvetica');
  return value.replace(new RegExp(NOT_LATIN, 'gu'), '?');
}

/** Railway letterhead: both logos, organisation, document title. Leaves doc.y below it. */
function letterhead(doc, title) {
  const width = doc.page.width - MARGIN * 2;
  const third = doc.page.width / 3;
  doc.rect(0, 0, doc.page.width, 6).fill(NAVY);
  doc.rect(third, 0, third, 6).fill(RED);

  doc.image(LOGOS.left, MARGIN, 20, { fit: [LOGO, LOGO] });
  doc.image(LOGOS.right, doc.page.width - MARGIN - LOGO, 20, { fit: [LOGO, LOGO] });
  const line = (text, y, size, color, bold = true) => {
    const t = useFont(doc, text, bold);
    doc.fontSize(size).fillColor(color).text(t, MARGIN + LOGO, y, { width: width - LOGO * 2, align: 'center', lineBreak: false });
  };
  if (INDIC) line('दक्षिण तट रेलवे · विजयवाड़ा मंडल', 18, 10, NAVY);
  line('SOUTH COAST RAILWAY', 34, 16, NAVY);
  line('VIJAYAWADA DIVISION · SCoRWWO', 53, 9, RED);
  line('Railway Landline Directory & Complaint Management System', 67, 8.5, MUTED, false);

  doc.moveTo(MARGIN, 86).lineTo(MARGIN + width, 86).lineWidth(1.2).strokeColor(NAVY).stroke();
  doc.moveTo(MARGIN, 88.5).lineTo(MARGIN + width, 88.5).lineWidth(0.5).strokeColor(RED).stroke();
  doc.rect(MARGIN, 96, width, 22).fill(NAVY);
  doc.font('Helvetica-Bold').fontSize(11).fillColor('white').text(title.toUpperCase(), MARGIN, 102, { width, align: 'center', characterSpacing: 0.8, lineBreak: false });
  doc.y = 128;
}

/** A new A4 document with the letterhead on every page. Call finish() when done. */
function createPdf(title) {
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: MARGIN, left: MARGIN, right: MARGIN, bottom: FOOTER },
    bufferPages: true,
    info: { Title: title, Author: 'South Coast Railway, Vijayawada Division' },
  });
  letterhead(doc, title);

  const newPage = () => {
    doc.addPage();
    letterhead(doc, title);
  };
  const room = () => doc.page.height - FOOTER - 8 - doc.y;

  return {
    doc,
    width: doc.page.width - MARGIN * 2,
    room,
    newPage,
    /** Starts a new page when fewer than `height` points are left. */
    ensure: (height) => {
      if (room() >= height) return false;
      newPage();
      return true;
    },
    finish(note) {
      const { start, count } = doc.bufferedPageRange();
      const generated = dateTime(new Date());
      for (let i = start; i < start + count; i += 1) {
        doc.switchToPage(i);
        doc.page.margins.bottom = 0; // allow text in the footer area without adding a page
        const y = doc.page.height - FOOTER + 6;
        const width = doc.page.width - MARGIN * 2;
        doc.moveTo(MARGIN, y - 5).lineTo(MARGIN + width, y - 5).lineWidth(0.5).strokeColor(LINE).stroke();
        doc.font('Helvetica').fontSize(7).fillColor(MUTED);
        doc.text(note, MARGIN, y, { width, lineBreak: false });
        doc.text(`Generated on ${generated}  |  Railway Helpline 139`, MARGIN, y + 11, { width, lineBreak: false });
        doc.text(`Page ${i - start + 1} of ${count}`, MARGIN, y + 11, { width, align: 'right', lineBreak: false });
      }
      doc.end();
    },
  };
}

/**
 * A bordered table that continues on the next page, repeating its column headings.
 * columns: [{ label?, width, bold?, fill? }]; rows: arrays of text.
 */
function table(pdf, columns, rows, { size = 9, pad = 5 } = {}) {
  const { doc } = pdf;
  const heading = columns.some((c) => c.label);

  const draw = (cells, isHeading) => {
    const height = Math.max(
      ...cells.map((cell, i) => {
        const t = useFont(doc, cell, isHeading || columns[i].bold);
        return doc.fontSize(size).heightOfString(t || ' ', { width: columns[i].width - pad * 2 });
      }),
    ) + pad * 2;
    if (!isHeading && pdf.ensure(height) && heading) draw(columns.map((c) => c.label), true);
    const y = doc.y;
    let x = MARGIN;
    cells.forEach((cell, i) => {
      const c = columns[i];
      if (isHeading || c.fill) doc.rect(x, y, c.width, height).fill(TINT);
      doc.rect(x, y, c.width, height).lineWidth(0.5).strokeColor(LINE).stroke();
      const t = useFont(doc, cell, isHeading || c.bold);
      doc.fontSize(size).fillColor(isHeading || c.fill ? NAVY : INK).text(t, x + pad, y + pad, { width: c.width - pad * 2 });
      x += c.width;
    });
    doc.y = y + height;
  };

  if (heading) {
    pdf.ensure(50);
    draw(columns.map((c) => c.label), true);
  }
  rows.forEach((r) => draw(r, false));
}

function section(pdf, title) {
  const { doc } = pdf;
  doc.y += 12;
  pdf.ensure(60);
  const y = doc.y;
  doc.rect(MARGIN, y, 3, 12).fill(RED);
  doc.font('Helvetica-Bold').fontSize(10.5).fillColor(NAVY).text(title, MARGIN + 9, y + 1);
  doc.y = y + 18;
}

/** Text in a bordered box. Very long text simply continues on the next page. */
function textBox(pdf, text) {
  const { doc } = pdf;
  const pad = 8;
  const width = pdf.width - pad * 2;
  const opts = { width, lineGap: 1.5 };
  const t = useFont(doc, text);
  doc.fontSize(9.5);
  const height = doc.heightOfString(t, opts) + pad * 2;
  // Boxes that fit on one page never split; longer ones are cut into page-sized pieces.
  if (height <= pdf.room() || height < 400) {
    pdf.ensure(height);
    const y = doc.y;
    doc.rect(MARGIN, y, pdf.width, height).lineWidth(0.5).strokeColor(LINE).stroke();
    useFont(doc, text);
    doc.fontSize(9.5).fillColor(INK).text(t, MARGIN + pad, y + pad, opts);
    doc.y = y + height;
    return;
  }
  const middle = Math.floor(t.length / 2);
  const space = t.indexOf(' ', middle);
  const cut = space === -1 ? middle : space + 1;
  textBox(pdf, t.slice(0, cut));
  textBox(pdf, t.slice(cut));
}

/** Complaint letter. `c` is the citizen view, so it never holds internal remarks or the full mobile number. */
function complaintPdf(c) {
  const isNew = c.status === 'SUBMITTED';
  const pdf = createPdf(isNew ? 'Complaint acknowledgement' : 'Complaint status report');
  const { doc, width } = pdf;

  // Reference box
  const top = doc.y;
  const cell = width / 3;
  doc.rect(MARGIN, top, width, 42).fillAndStroke(TINT, LINE);
  [
    ['COMPLAINT ID', c.complaintNumber, NAVY],
    ['REGISTERED ON', dateTime(c.submittedAt), NAVY],
    ['CURRENT STATUS', statusLabel(c.status), c.status === 'REJECTED' ? RED : ['RESOLVED', 'CLOSED'].includes(c.status) ? '#047857' : NAVY],
  ].forEach(([label, value, color], i) => {
    const x = MARGIN + cell * i;
    if (i) doc.moveTo(x, top + 7).lineTo(x, top + 35).lineWidth(0.5).strokeColor(LINE).stroke();
    doc.font('Helvetica').fontSize(7).fillColor(MUTED).text(label, x + 10, top + 9, { width: cell - 16, lineBreak: false });
    doc.font('Helvetica-Bold').fontSize(i === 1 ? 9.5 : 11.5).fillColor(color).text(value, x + 10, top + 21, { width: cell - 14, lineBreak: false });
  });
  doc.y = top + 42;

  section(pdf, 'Complaint details');
  const label = 92;
  const four = [
    { width: label, bold: true, fill: true },
    { width: width / 2 - label },
    { width: label, bold: true, fill: true },
    { width: width / 2 - label },
  ];
  table(pdf, four, [
    ['Landline number', c.landlineNumber, 'Registered mobile', c.mobileMasked],
    ['Office', c.officeName, 'Division', c.railwayDivision],
    ['Location', c.officeLocation, 'Type of problem', c.complaintCategoryLabel],
    ['Last updated', dateTime(c.updatedAt), 'Feedback', c.feedback ? `${c.feedback.rating} out of 5` : 'Not given'],
  ]);

  section(pdf, 'Description of the problem');
  textBox(pdf, c.description);

  const remarks = c.status === 'REJECTED' ? c.rejectionReason : c.latestRemarks;
  if (remarks && !isNew) {
    section(pdf, c.status === 'REJECTED' ? 'Reason for rejection' : 'Remarks from the railway');
    textBox(pdf, remarks);
  }

  section(pdf, 'Action taken');
  table(
    pdf,
    [{ label: 'S. No.', width: 42 }, { label: 'Date and time', width: 140 }, { label: 'Status', width: 90, bold: true }, { label: 'Remarks', width: width - 272 }],
    c.timeline.map((t, i) => [String(i + 1), dateTime(t.at), statusLabel(t.status), t.remarks || '-']),
  );

  section(pdf, 'Please note');
  doc.font('Helvetica').fontSize(8.5).fillColor(INK);
  [
    'Quote the complaint ID in all communication about this complaint.',
    'To see the latest status, open Track Complaint on the website and enter the landline number and registered mobile number.',
    'The railway never asks for a password, OTP or payment to attend to a landline complaint.',
  ].forEach((n, i) => {
    pdf.ensure(26);
    const y = doc.y;
    doc.font('Helvetica').fontSize(8.5).fillColor(INK).text(`${i + 1}.`, MARGIN + 4, y);
    doc.text(n, MARGIN + 18, y, { width: width - 18 });
    doc.y += 3;
  });

  pdf.finish(`${c.complaintNumber}  |  This is a computer-generated document and does not need a signature.`);
  return doc;
}

/** Public directory, one table per division. */
function directoryPdf(items) {
  const pdf = createPdf('Landline directory');
  const { doc, width } = pdf;
  doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(`${items.length} landline number${items.length === 1 ? '' : 's'}`, MARGIN, doc.y, { width, align: 'center' });
  if (!items.length) doc.fontSize(11).fillColor(INK).text('No landline numbers found for this division or department.', MARGIN, doc.y + 16, { width, align: 'center' });

  const columns = [
    { label: 'S. No.', width: 38 },
    { label: 'Landline', width: 82, bold: true },
    { label: 'Office', width: 130 },
    { label: 'Department', width: 92 },
    { label: 'Location / section', width: width - 392 },
    { label: 'Status', width: 50 },
  ];
  let n = 0;
  for (const division of new Set(items.map((i) => i.railwayDivision))) {
    section(pdf, `${division} Division`);
    table(
      pdf,
      columns,
      items
        .filter((i) => i.railwayDivision === division)
        .map((i) => [
          String((n += 1)),
          i.landlineNumber,
          i.officeName,
          i.department,
          i.section ? `${i.location}, ${i.section}` : i.location,
          i.operationalStatus === 'ACTIVE' ? 'Active' : 'Inactive',
        ]),
      { size: 8, pad: 4 },
    );
  }
  pdf.finish('Public landline numbers only. Computer-generated document.');
  return doc;
}

function sendPdf(res, filename, doc) {
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${filename}"`, 'Cache-Control': 'no-store' });
  doc.pipe(res);
}

module.exports = { complaintPdf, directoryPdf, sendPdf };
