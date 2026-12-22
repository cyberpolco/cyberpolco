import { reportProblem } from "./report";

/** Runs a daily job; if the whole job crashes, reports it before failing. */
export async function reportIfJobFails<T>(job: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (err) {
    await reportProblem({
      key: `job:${job}`,
      severity: "daily",
      title: `Daily job failed: ${job}`,
      details: "It stopped before finishing. It runs again tomorrow; if it fails twice, it needs a developer.",
      link: "/admin/dashboard",
    });
    throw err;
  }
}
