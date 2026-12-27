"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Keeps the QR code current, and notices when the phone has been linked. */
export default function RefreshWhileLinking() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 8_000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
