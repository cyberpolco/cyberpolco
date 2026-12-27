export type Box = { left: number; top: number; width: number; height: number };
type Size = { width: number; height: number };

const GAP = 14;
const MARGIN = 16;

/** Where the walkthrough's card goes so that it's fully on screen and, if possible, beside what it's about. */
export function placeCard(target: Box | null, card: Size, view: Size): { left: number; top: number } {
  const keepIn = (value: number, size: number, max: number) =>
    Math.max(MARGIN, Math.min(value, max - size - MARGIN));
  if (!target) return { left: (view.width - card.width) / 2, top: Math.max(MARGIN, (view.height - card.height) / 2) };

  const right = target.left + target.width + GAP;
  if (right + card.width + MARGIN <= view.width) {
    return { left: right, top: keepIn(target.top, card.height, view.height) };
  }
  const left = keepIn(target.left, card.width, view.width);
  const below = target.top + target.height + GAP;
  if (below + card.height + MARGIN <= view.height) return { left, top: below };
  const above = target.top - GAP - card.height;
  if (above >= MARGIN) return { left, top: above };
  // No room beside it: at the end of the screen it's furthest from.
  const inLowerHalf = target.top + target.height / 2 > view.height / 2;
  return { left, top: inLowerHalf ? MARGIN : Math.max(MARGIN, view.height - card.height - MARGIN) };
}
