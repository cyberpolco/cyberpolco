// Dashes for a certificate number while it is being typed. Runs in the
// browser, so it only knows the group lengths: the format itself stays in
// number.ts, on the server.
const GROUPS = [3, 4, 2, 6, 2];
// The last group is an ending only some older numbers have, so no dash is offered before it.
const LAST_USUAL_GROUP = 3;

const plain = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** `deleting` keeps a dash the person has just erased from coming straight back. */
export function dashTypedNumber(value: string, deleting = false): string {
  let rest = plain(value);
  let out = "";
  for (const [i, size] of GROUPS.entries()) {
    const part = rest.slice(0, size);
    rest = rest.slice(size);
    out += part;
    const full = part.length === size;
    if (!full || i === GROUPS.length - 1) break;
    if (rest || (!deleting && i < LAST_USUAL_GROUP)) out += "-";
    else break;
  }
  return out;
}

/** Where the cursor belongs in `formatted`, given the text that was before it. */
export function caretAfter(formatted: string, before: string, deleting = false): number {
  const wanted = plain(before).length;
  let seen = 0;
  let i = 0;
  while (i < formatted.length && seen < wanted) if (formatted[i++] !== "-") seen++;
  if (!deleting && wanted > 0 && formatted[i] === "-") i++;
  return i;
}
