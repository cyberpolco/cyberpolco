import { expect, it } from "vitest";
import { effectiveNumbers, parseOwnNumbers } from "./own-numbers";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [k, v] of Object.entries(values)) data.set(k, v);
  return data;
}

it("reads each number, and empty as the main one", () => {
  expect(parseOwnNumbers(form({ momoPhone: "+243 82 811 77 10", smsPhone: " ", whatsappPhone: "+264812314352" }))).toEqual({
    ok: true,
    numbers: { momoPhone: "+243828117710", smsPhone: null, whatsappPhone: "+264812314352" },
  });
});

it("says which number is wrong", () => {
  expect(parseOwnNumbers(form({ smsPhone: "0991234567" }))).toEqual({ ok: false, field: "smsPhone" });
});

it("uses one number for everything unless told otherwise", () => {
  const main = "+243 99 123 45 67";
  const all = { momo: "+243991234567", sms: "+243991234567", whatsapp: "+243991234567" };
  expect(effectiveNumbers(undefined, main)).toEqual(all);
  expect(effectiveNumbers({ momoPhone: null, smsPhone: null, whatsappPhone: "+264812314352" }, main)).toEqual({
    ...all,
    whatsapp: "+264812314352",
  });
  expect(effectiveNumbers(undefined, null)).toEqual({ momo: undefined, sms: undefined, whatsapp: undefined });
});
