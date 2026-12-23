import PptxGenJS from 'pptxgenjs';
import { LINE, PAGE, type Page } from './layout.ts';

const inch = (points: number) => points / 72;

export async function pptx(pages: Page[], title: string): Promise<Buffer> {
  const deck = new (PptxGenJS as unknown as typeof PptxGenJS.default)();
  deck.defineLayout({ name: 'PAGE', width: inch(PAGE.width), height: inch(PAGE.height) });
  deck.layout = 'PAGE';
  deck.title = title;
  for (const page of pages) {
    const slide = deck.addSlide();
    for (const i of page) {
      const place = { x: inch(i.x), y: inch(i.y), w: inch(i.w), h: inch(i.h) };
      if (i.kind === 'box') { slide.addShape('rect', { ...place, fill: { color: i.color } }); continue; }
      if (i.kind === 'picture') { slide.addImage({ ...place, data: `image/png;base64,${i.file.toString('base64')}` }); continue; }
      // The lines end where the layout says, so PowerPoint isn't asked to wrap or to shrink anything.
      slide.addText(i.lines.map((text, n) => ({ text, options: { softBreakBefore: n > 0 } })), {
        ...place, fontFace: 'Arial', fontSize: i.size, bold: i.bold, color: i.color, lineSpacing: i.size * LINE, margin: 0, valign: 'top', wrap: false, fit: 'none',
      });
    }
  }
  return await deck.write({ outputType: 'nodebuffer' }) as Buffer;
}
