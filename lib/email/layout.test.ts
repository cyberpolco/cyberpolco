import { describe, expect, it } from "vitest";
import { applyHouseStyles, previewText, renderEmailLayout } from "./layout";

describe("applyHouseStyles", () => {
  it("styles bare tags with the house fonts", () => {
    const html = applyHouseStyles("<h2>Hi</h2><p>Body <a href=\"x\">link</a></p>");
    expect(html).toMatch(/<h2 style="[^"]*Telegraf[^"]*">Hi<\/h2>/);
    expect(html).toMatch(/<p style="[^"]*Poppins[^"]*">/);
    expect(html).toMatch(/<a style="[^"]*color:#626fda[^"]*" href="x">/);
  });

  it("keeps an author's own style after the house style, so it wins", () => {
    const html = applyHouseStyles('<p class="x" style="color:red">Hi</p>');
    expect(html).toMatch(/<p class="x" style="[^"]*Poppins[^"]*color:red">/);
  });

  it("leaves look-alike tags alone", () => {
    const html = applyHouseStyles("<pre>x</pre><br><abbr>y</abbr><bdi>z</bdi>");
    expect(html).toBe("<pre>x</pre><br><abbr>y</abbr><bdi>z</bdi>");
  });

  it("renders a link with class=\"button\" as the brand button", () => {
    const html = applyHouseStyles('<a class="button" href="x">Log in</a>');
    expect(html).toMatch(/<a style="display:inline-block;[^"]*background:#626fda[^"]*" class="button" href="x">/);
  });

  it("handles self-closing hr", () => {
    expect(applyHouseStyles("<hr />")).toMatch(/^<hr style="[^"]+" \/>$/);
  });
});

describe("previewText", () => {
  it("strips tags and collapses whitespace", () => {
    expect(previewText("<h2>Hello  Ada,</h2>\n<p>Your&nbsp;account</p>")).toBe("Hello Ada, Your account");
  });

  it("truncates long text", () => {
    expect(previewText(`<p>${"a".repeat(200)}</p>`, 20)).toHaveLength(20);
  });
});

describe("renderEmailLayout", () => {
  it("wraps the styled body between the brand header and the signature", () => {
    const html = renderEmailLayout({ body: "<p>Hello</p>", subject: "Hi & bye", from: "Cyber PolCo <noreply@cyberpolco.com>" });
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).toContain("<title>Hi &amp; bye</title>");
    const header = html.indexOf('alt="Cyber PolCo"');
    const body = html.indexOf(">Hello</p>");
    const signature = html.indexOf("Informations g&eacute;n&eacute;rales");
    expect(header).toBeGreaterThan(-1);
    expect(body).toBeGreaterThan(header);
    expect(signature).toBeGreaterThan(body);
  });

  it("draws the top bar and the signature bar with images, which dark mode doesn't recolour", () => {
    const html = renderEmailLayout({ body: "<p>Hello</p>", subject: "Hi", from: "noreply@cyberpolco.com" });
    const bars = [...html.matchAll(/email-signature\/bar-(\w+)\.png/g)].map((m) => m[1]);
    expect(bars).toEqual(["blue", "red", "yellow", "blue", "red", "yellow"]);
  });
});
