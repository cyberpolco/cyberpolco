import { describe, expect, it } from "vitest";
import { placeCard } from "./place-card";

const card = { width: 340, height: 240 };
const desktop = { width: 1280, height: 720 };
const phone = { width: 375, height: 667 };

describe("placeCard", () => {
  it("centres the card when there's nothing to point at", () => {
    expect(placeCard(null, card, desktop)).toEqual({ left: 470, top: 240 });
  });

  it("goes to the right of a menu entry, without leaving the screen", () => {
    expect(placeCard({ left: 20, top: 100, width: 200, height: 40 }, card, desktop)).toEqual({ left: 234, top: 100 });
    expect(placeCard({ left: 20, top: 690, width: 200, height: 30 }, card, desktop).top).toBe(464);
  });

  it("goes below on a phone, or above near the bottom", () => {
    expect(placeCard({ left: 100, top: 90, width: 260, height: 40 }, card, phone)).toEqual({ left: 19, top: 144 });
    expect(placeCard({ left: 0, top: 610, width: 90, height: 56 }, card, phone)).toEqual({ left: 16, top: 356 });
  });

  it("stays on screen when there's no room beside it", () => {
    expect(placeCard({ left: 10, top: 150, width: 355, height: 400 }, card, phone).top).toBe(16);
  });
});
