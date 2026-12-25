"use client";

import { useRef } from "react";
import { caretAfter, dashTypedNumber } from "@/lib/certificates/typed-number";

export default function NumberInput({ label, defaultValue }: { label: string; defaultValue: string }) {
  const previous = useRef(defaultValue);

  function addDashes(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const deleting = input.value.length < previous.current.length;
    const before = input.value.slice(0, input.selectionStart ?? input.value.length);
    const formatted = dashTypedNumber(input.value, deleting);
    if (formatted !== input.value) {
      const caret = caretAfter(formatted, before, deleting);
      input.value = formatted;
      input.setSelectionRange(caret, caret);
    }
    previous.current = formatted;
  }

  return (
    <input
      name="number"
      defaultValue={defaultValue}
      onChange={addDashes}
      required
      maxLength={40}
      aria-label={label}
      autoComplete="off"
      autoCapitalize="characters"
      autoCorrect="off"
      spellCheck={false}
      className="w-full rounded-lg border border-black/10 px-4 py-3 font-mono uppercase"
    />
  );
}
