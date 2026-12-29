"use client";

import { useEffect, useRef } from "react";

/** Sends its form as soon as the page opens: the time ran out while away. */
export default function HandInSaved() {
  const ref = useRef<HTMLInputElement>(null);
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    ref.current?.form?.requestSubmit();
  }, []);
  return <input ref={ref} type="hidden" name="useSaved" value="1" />;
}
