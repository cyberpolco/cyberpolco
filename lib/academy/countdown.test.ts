import { expect, it } from "vitest";
import { splitCountdown } from "./countdown";
import { lockedTestProps } from "./quiz";
import type { Quiz } from "@/lib/db/academy";

it("splits the seconds left", () => {
  expect(splitCountdown(2 * 86_400 + 3 * 3600 + 4 * 60 + 5)).toEqual({ days: 2, hours: 3, minutes: 4, seconds: 5 });
  expect(splitCountdown(86_399)).toEqual({ days: 0, hours: 23, minutes: 59, seconds: 59 });
  expect(splitCountdown(0)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
});

it("tells a waiting student how many questions there are, never the questions", () => {
  const quiz = { id: "q", title: "Test 1", availableAt: null, questions: [{ text: "Secret?", correctOptionIndex: 1 }] } as unknown as Quiz;
  const props = lockedTestProps(quiz, new Date("2027-01-01T00:00:00Z"));
  expect(props).toEqual({ opensAt: null,
    closesAt: null, serverNow: "2027-01-01T00:00:00.000Z", minutes: null, attempts: 1, questions: 1 });
});
