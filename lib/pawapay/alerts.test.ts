import { beforeEach, expect, it, vi } from "vitest";
import { reportProblem } from "@/lib/problems/report";
import { reportPawaPayRejection, reportPawaPayUnreachable } from "./alerts";

beforeEach(() => vi.mocked(reportProblem).mockClear());

it("ignores mistakes in the customer's phone number", async () => {
  await reportPawaPayUnreachable(new Error("PawaPay predict provider failed with HTTP 400: {}"));
  await reportPawaPayRejection("INVALID_PHONE_NUMBER");
  expect(reportProblem).not.toHaveBeenCalled();
});

it("reports pawaPay being down or refusing us", async () => {
  await reportPawaPayUnreachable(new Error("PawaPay predict provider failed with HTTP 401: {}"));
  await reportPawaPayUnreachable(new TypeError("fetch failed"));
  await reportPawaPayRejection("DEPOSITS_NOT_ALLOWED");
  expect(vi.mocked(reportProblem).mock.calls.map(([p]) => p.key)).toEqual([
    "pawapay.unreachable",
    "pawapay.unreachable",
    "pawapay.rejected:DEPOSITS_NOT_ALLOWED",
  ]);
});
