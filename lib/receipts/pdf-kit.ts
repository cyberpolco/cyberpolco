import { PDFDocument, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { RECEIPT_LOGO_PNG_BASE64 } from "./logo";
import { POPPINS_REGULAR_TTF_BASE64, POPPINS_SEMIBOLD_TTF_BASE64 } from "./fonts";

// Shared letterhead for every PDF the app generates (receipts, proof of
// registration), so they all carry the same logo, legal block and footer.

export const COMPANY = {
  name: "Cyber PolCo",
  addressLines: [
    "17 Av/Belgique, C/Diulu",
    "Mbujimayi, K-OR",
    "Congo - Kinshasa",
    "Tax ID: A2527465G",
    "ID NAT 09-F4300-N69044N: RCCM",
    "CD/MJM/RCCM/25-A-00430",
  ],
  emails: "info@cyberpolco.com / support@cyberpolco.com / sales@cyberpolco.com",
  phone: "+243 82 811 77 10 / +264 81 23 14 352",
  website: "www.cyberpolco.com",
};

export const INK = rgb(0.1, 0.1, 0.12);
export const MUTED = rgb(0.45, 0.45, 0.48);
export const RULE = rgb(0.88, 0.88, 0.9);
export const NAVY = rgb(0.21, 0.23, 0.31);
export const GREEN = rgb(0.13, 0.55, 0.3);
export const WHITE = rgb(1, 1, 1);

export const PAGE_LEFT = 40;
export const PAGE_RIGHT = 555;

export type TextOptions = { size?: number; f?: PDFFont; color?: RGB; align?: "left" | "right" | "center"; width?: number };

export type BrandedPage = {
  page: PDFPage;
  font: PDFFont;
  bold: PDFFont;
  logo: PDFImage;
  text: (s: string, x: number, y: number, opts?: TextOptions) => void;
  rule: (y: number, x1?: number, x2?: number, thickness?: number) => void;
  wrap: (s: string, f: PDFFont, size: number, maxWidth: number) => string[];
  footer: () => void;
};

// Poppins covers Latin, Latin-1/Extended and Devanagari; swap anything else
// (e.g. a name typed in another script, an emoji) for "?" rather than
// letting drawText throw.
function safe(f: PDFFont, s: string): string {
  return Array.from(s)
    .map((ch) => {
      try {
        f.encodeText(ch);
        return ch;
      } catch {
        return "?";
      }
    })
    .join("");
}

// The website's font (Poppins: regular body, semibold for "bold") and logo,
// embedded once per document however many pages it has. Subset, so a PDF
// only carries the glyphs it uses (a few KB, not the full ~160 KB fonts).
const ASSETS = new WeakMap<PDFDocument, Promise<{ font: PDFFont; bold: PDFFont; logo: PDFImage }>>();

function brandAssets(doc: PDFDocument) {
  let assets = ASSETS.get(doc);
  if (!assets) {
    doc.registerFontkit(fontkit);
    assets = Promise.all([
      doc.embedFont(Buffer.from(POPPINS_REGULAR_TTF_BASE64, "base64"), { subset: true }),
      doc.embedFont(Buffer.from(POPPINS_SEMIBOLD_TTF_BASE64, "base64"), { subset: true }),
      doc.embedPng(Buffer.from(RECEIPT_LOGO_PNG_BASE64, "base64")),
    ]).then(([font, bold, logo]) => ({ font, bold, logo }));
    ASSETS.set(doc, assets);
  }
  return assets;
}

// Adds one A4 page to `doc` with fonts, logo and drawing helpers ready.
export async function addBrandedPage(doc: PDFDocument): Promise<BrandedPage> {
  const page = doc.addPage([595.28, 841.89]);
  const { font, bold, logo } = await brandAssets(doc);

  const text = (s: string, x: number, y: number, opts: TextOptions = {}) => {
    const f = opts.f ?? font;
    const size = opts.size ?? 8.5;
    const str = safe(f, s);
    const w = f.widthOfTextAtSize(str, size);
    const dx = opts.align === "right" ? -w : opts.align === "center" ? ((opts.width ?? 0) - w) / 2 : 0;
    page.drawText(str, { x: x + dx, y, size, font: f, color: opts.color ?? INK });
  };

  const rule = (y: number, x1 = PAGE_LEFT, x2 = PAGE_RIGHT, thickness = 0.75) =>
    page.drawLine({ start: { x: x1, y }, end: { x: x2, y }, thickness, color: RULE });

  const wrap = (s: string, f: PDFFont, size: number, maxWidth: number): string[] => {
    const lines: string[] = [];
    let line = "";
    for (const word of safe(f, s).split(" ")) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && f.widthOfTextAtSize(candidate, size) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    return lines;
  };

  const footer = () => {
    rule(110, PAGE_LEFT, PAGE_RIGHT, 1.25);
    text(COMPANY.name, PAGE_LEFT, 92);
    text("Email: ", PAGE_LEFT, 81, { f: bold });
    text(COMPANY.emails, PAGE_LEFT + bold.widthOfTextAtSize("Email: ", 8.5), 81);
    text(COMPANY.phone, PAGE_LEFT, 70);
    text(COMPANY.website, PAGE_LEFT, 59, { color: MUTED });
  };

  return { page, font, bold, logo, text, rule, wrap, footer };
}

// Concatenates PDFs (each given as raw bytes) into one document, in order.
export async function mergePdfs(parts: Uint8Array[], title: string): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  merged.setTitle(title);
  merged.setAuthor(COMPANY.name);
  for (const bytes of parts) {
    const src = await PDFDocument.load(bytes);
    for (const p of await merged.copyPages(src, src.getPageIndices())) merged.addPage(p);
  }
  return merged.save();
}
