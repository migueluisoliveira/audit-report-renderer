import PDFDocument from 'pdfkit';
import { lineHeight, PAGE, type Page } from './layout.ts';
import { FONTS } from './text.ts';

export function pdf(pages: Page[], title: string): Promise<Buffer> {
  const doc = new PDFDocument({ size: [PAGE.width, PAGE.height], margin: 0, autoFirstPage: false, lang: 'en', displayTitle: true, info: { Title: title } });
  const parts: Buffer[] = [];
  doc.registerFont('regular', FONTS.regular).registerFont('bold', FONTS.bold);
  for (const page of pages) {
    doc.addPage();
    for (const i of page) {
      if (i.kind === 'box') { doc.rect(i.x, i.y, i.w, i.h).fill(`#${i.color}`); continue; }
      if (i.kind === 'picture') { doc.image(i.file, i.x, i.y, { width: i.w, height: i.h }); continue; }
      doc.font(i.bold ? 'bold' : 'regular').fontSize(i.size).fillColor(`#${i.color}`);
      // One call per line, because the layout has already decided where lines end.
      i.lines.forEach((l, n) => doc.text(l, i.x, i.y + n * lineHeight(i.size) + (lineHeight(i.size) - 1.15 * i.size) / 2, { lineBreak: false }));
    }
  }
  return new Promise((done, failed) => {
    doc.on('data', (d: Buffer) => parts.push(d)).on('end', () => done(Buffer.concat(parts))).on('error', failed);
    doc.end();
  });
}
