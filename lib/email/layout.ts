/**
 * The one design every outgoing email shares (applied by sendEmail): a
 * light page, a white card with the brand header, the message body in the
 * same fonts and colours as the signature footer, then the signature.
 *
 * Template bodies are plain HTML edited by staff under /admin/templates
 * (<h2>, <p>, <ul>, <a>, <strong>…), so the layout styles those tags itself
 * with inline styles: many mail clients (Outlook, older Gmail apps) ignore
 * <style> blocks, and staff shouldn't have to write inline CSS. A style an
 * author did write on a tag is kept and wins.
 */

import { BRAND, EMAIL_FONT, HEADING_FONT, colorBar, renderSignature } from "./signature";

const ASSET_BASE = "https://www.cyberpolco.com/email-signature";

const TAG_STYLES: Record<string, string> = {
  h1: `margin:0 0 16px;font-family:${HEADING_FONT};font-size:24px;line-height:32px;font-weight:bold;color:${BRAND.navy};`,
  h2: `margin:0 0 16px;font-family:${HEADING_FONT};font-size:21px;line-height:28px;font-weight:bold;color:${BRAND.navy};`,
  h3: `margin:24px 0 8px;font-family:${HEADING_FONT};font-size:16px;line-height:22px;font-weight:bold;color:${BRAND.navy};`,
  p: `margin:0 0 14px;font-family:${EMAIL_FONT};font-size:15px;line-height:24px;color:${BRAND.text};`,
  ul: `margin:0 0 16px;padding:14px 18px 14px 34px;background:#f4f5fb;border-radius:10px;font-family:${EMAIL_FONT};font-size:15px;line-height:24px;color:${BRAND.text};`,
  ol: `margin:0 0 16px;padding:14px 18px 14px 34px;background:#f4f5fb;border-radius:10px;font-family:${EMAIL_FONT};font-size:15px;line-height:24px;color:${BRAND.text};`,
  li: `margin:0 0 4px;font-family:${EMAIL_FONT};font-size:15px;line-height:24px;color:${BRAND.text};`,
  a: `color:${BRAND.blue};font-weight:bold;text-decoration:underline;word-break:break-all;`,
  strong: `font-weight:bold;color:${BRAND.navy};`,
  b: `font-weight:bold;color:${BRAND.navy};`,
  hr: `border:0;border-top:1px solid #e6e8f0;margin:24px 0;height:0;`,
  blockquote: `margin:0 0 16px;padding:10px 16px;border-left:3px solid ${BRAND.blue};background:#f4f5fb;font-family:${EMAIL_FONT};font-size:15px;line-height:24px;color:${BRAND.text};`,
  td: `font-family:${EMAIL_FONT};font-size:15px;line-height:22px;color:${BRAND.text};`,
  th: `font-family:${EMAIL_FONT};font-size:13px;line-height:20px;font-weight:bold;color:${BRAND.navy};text-align:left;`,
};

// <a class="button"> in a template body renders as the brand button.
const BUTTON_STYLE = `display:inline-block;padding:13px 26px;background:${BRAND.blue};border-radius:999px;font-family:${EMAIL_FONT};font-size:15px;line-height:20px;font-weight:bold;color:#ffffff;text-decoration:none;`;
const BUTTON_CLASS = /\sclass\s*=\s*(["'])[^"']*\bbutton\b[^"']*\1/i;

const TAG_PATTERN = new RegExp(`<(${Object.keys(TAG_STYLES).join("|")})(\\s[^>]*)?>`, "gi");
const STYLE_ATTR = /\sstyle\s*=\s*(["'])([\s\S]*?)\1/i;

/** Adds the house style to each known tag; an existing style attribute is kept and takes precedence. */
export function applyHouseStyles(html: string): string {
  return html.replace(TAG_PATTERN, (match, tag: string, attrs: string | undefined) => {
    const rest = attrs ?? "";
    const base = tag.toLowerCase() === "a" && BUTTON_CLASS.test(rest) ? BUTTON_STYLE : TAG_STYLES[tag.toLowerCase()];
    const existing = rest.match(STYLE_ATTR);
    if (existing) {
      const merged = rest.replace(STYLE_ATTR, ` style=${existing[1]}${base}${existing[2]}${existing[1]}`);
      return `<${tag}${merged}>`;
    }
    return `<${tag} style="${base}"${rest}>`;
  });
}

/** Plain text for the inbox preview line: the first words of the body. */
export function previewText(html: string, max = 110): string {
  const text = html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** The full email document: header, styled body, signature footer. */
export function renderEmailLayout({ body, subject, from }: { body: string; subject: string; from: string }): string {
  const preheader = escapeAttr(previewText(body));
  const bar = (color: "blue" | "red" | "yellow") =>
    `<td width="33.33%" height="5" bgcolor="${BRAND[color]}" style="width:33.33%;height:5px;padding:0;background:${BRAND[color]};font-size:0;line-height:0;">${colorBar(color, 200, 5, "100%")}</td>`;

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<title>${escapeAttr(subject)}</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap');
@media only screen and (max-width:620px){
  .cp-outer{padding:0 !important;}
  .cp-card{width:100% !important;border-radius:0 !important;}
  .cp-pad{padding-left:20px !important;padding-right:20px !important;}
  .cp-sig{width:100% !important;}
  .cp-sig-logo{display:none !important;}
}
</style>
</head>
<body style="margin:0;padding:0;background:${BRAND.page};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BRAND.page}" style="background:${BRAND.page};">
<tr><td class="cp-outer" align="center" style="padding:24px 0;">
<table role="presentation" class="cp-card" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:100%;background:#ffffff;border-radius:14px;overflow:hidden;border-collapse:separate;">
<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>${bar("blue")}${bar("red")}${bar("yellow")}</tr></table></td></tr>
<tr><td class="cp-pad" style="padding:22px 36px 6px;">
<a href="https://www.cyberpolco.com" style="text-decoration:none;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding-right:10px;"><img src="${ASSET_BASE}/logo.png" width="36" height="36" alt="Cyber PolCo" style="display:block;border:0;width:36px;height:36px;"></td>
<td style="font-family:${HEADING_FONT};font-size:18px;line-height:24px;font-weight:bold;color:${BRAND.navy};">Cyber PolCo</td>
</tr></table></a>
</td></tr>
<tr><td class="cp-pad" style="padding:18px 36px 8px;font-family:${EMAIL_FONT};font-size:15px;line-height:24px;color:${BRAND.text};">
${applyHouseStyles(body)}
</td></tr>
<tr><td class="cp-pad" style="padding:8px 36px 28px;">
<div style="border-top:1px solid #e6e8f0;padding-top:24px;">${renderSignature(from, 528)}</div>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
