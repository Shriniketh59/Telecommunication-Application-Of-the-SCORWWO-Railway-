const PDFDocument = require('pdfkit');
const prisma = require('../config/prisma');

const MAX_ROWS = 5000;

/** Public directory listing (only records approved for public access). */
async function listDirectory({ division, department } = {}) {
  const where = {
    isPublic: true,
    ...(division ? { railwayDivision: { equals: division, mode: 'insensitive' } } : {}),
    ...(department ? { department: { equals: department, mode: 'insensitive' } } : {}),
  };
  const [items, divisions, departments] = await prisma.$transaction([
    prisma.landline.findMany({
      where,
      orderBy: [{ railwayDivision: 'asc' }, { department: 'asc' }, { officeName: 'asc' }],
      take: MAX_ROWS,
      select: {
        landlineNumber: true,
        department: true,
        officeName: true,
        railwayDivision: true,
        location: true,
        section: true,
        operationalStatus: true,
        latitude: true,
        longitude: true,
      },
    }),
    prisma.landline.findMany({ where: { isPublic: true }, distinct: ['railwayDivision'], select: { railwayDivision: true }, orderBy: { railwayDivision: 'asc' } }),
    prisma.landline.findMany({ where: { isPublic: true }, distinct: ['department'], select: { department: true }, orderBy: { department: 'asc' } }),
  ]);
  return {
    items,
    total: items.length,
    divisions: divisions.map((d) => d.railwayDivision),
    departments: departments.map((d) => d.department),
  };
}

/** Streams the public directory as an A4 PDF, grouped by division. */
async function streamDirectoryPdf(res, filters) {
  const { items } = await listDirectory(filters);
  const doc = new PDFDocument({ size: 'A4', margin: 40, info: { Title: 'Railway Landline Directory', Author: 'SCoRWWO Vijayawada Division' } });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="railway-landline-directory-${new Date().toISOString().slice(0, 10)}.pdf"`);
  doc.pipe(res);

  const NAVY = '#10264b';
  const RED = '#c8102e';
  const cols = [
    { key: 'landlineNumber', label: 'Landline', width: 85 },
    { key: 'officeName', label: 'Office', width: 140 },
    { key: 'department', label: 'Department', width: 100 },
    { key: 'location', label: 'Location / section', width: 130 },
    { key: 'operationalStatus', label: 'Status', width: 50 },
  ];
  const left = doc.page.margins.left;
  const bottom = () => doc.page.height - doc.page.margins.bottom - 20;

  const header = () => {
    doc.rect(0, 0, doc.page.width, 6).fill(NAVY);
    doc.rect(doc.page.width / 3, 0, doc.page.width / 3, 6).fill(RED);
    doc.fillColor(RED).font('Helvetica-Bold').fontSize(8).text('SOUTH COAST RAILWAY · VIJAYAWADA DIVISION', left, 22, { characterSpacing: 1 });
    doc.fillColor(NAVY).fontSize(16).text('Railway Landline Directory', left, 34);
    doc.fillColor('#64748b').font('Helvetica').fontSize(8).text(
      `Public directory · Generated ${new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())} · ${items.length} record(s)`,
      left,
      54,
    );
    doc.moveTo(left, 68).lineTo(doc.page.width - left, 68).lineWidth(0.5).strokeColor('#cbd5e1').stroke();
    doc.y = 78;
  };

  const tableHeader = () => {
    let x = left;
    const y = doc.y;
    doc.rect(left, y - 3, doc.page.width - left * 2, 16).fill('#eef3fb');
    doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(8);
    for (const c of cols) {
      doc.text(c.label, x + 3, y, { width: c.width - 6 });
      x += c.width;
    }
    doc.y = y + 16;
  };

  const footer = () => {
    doc.fillColor('#94a3b8').font('Helvetica').fontSize(7).text('SCoRWWO · Railway Helpline 139', left, doc.page.height - 30, { lineBreak: false });
  };

  header();
  if (!items.length) {
    doc.fillColor('#334155').fontSize(11).text('No public landline records found for the selected filters.', left, doc.y + 10);
  }

  let division = null;
  for (const row of items) {
    if (row.railwayDivision !== division) {
      division = row.railwayDivision;
      if (doc.y > bottom() - 60) {
        footer();
        doc.addPage();
        header();
      }
      doc.moveDown(0.6);
      doc.fillColor(RED).font('Helvetica-Bold').fontSize(11).text(`${division} Division`, left);
      doc.moveDown(0.3);
      tableHeader();
    }
    const values = {
      ...row,
      location: row.section ? `${row.location} — ${row.section}` : row.location,
      operationalStatus: row.operationalStatus === 'ACTIVE' ? 'Active' : 'Inactive',
    };
    doc.font('Helvetica').fontSize(8);
    const h = Math.max(...cols.map((c) => doc.heightOfString(String(values[c.key] ?? ''), { width: c.width - 6 }))) + 6;
    if (doc.y + h > bottom()) {
      footer();
      doc.addPage();
      header();
      tableHeader();
    }
    let x = left;
    const y = doc.y;
    for (const c of cols) {
      doc.fillColor(c.key === 'landlineNumber' ? NAVY : '#1e293b').font(c.key === 'landlineNumber' ? 'Helvetica-Bold' : 'Helvetica');
      doc.text(String(values[c.key] ?? ''), x + 3, y + 3, { width: c.width - 6 });
      x += c.width;
    }
    doc.moveTo(left, y + h).lineTo(doc.page.width - left, y + h).lineWidth(0.3).strokeColor('#e2e8f0').stroke();
    doc.y = y + h;
  }
  footer();
  doc.end();
}

module.exports = { listDirectory, streamDirectoryPdf };
