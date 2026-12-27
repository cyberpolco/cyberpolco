import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { isStop, MAX_AGE_MS, Outbox, type Report } from "./outbox.ts";

function setup() {
  const db = new DatabaseSync(":memory:");
  const clock = { now: Date.UTC(2027, 0, 5, 9) };
  const outbox = new Outbox(db, () => clock.now);
  const reports = async () => {
    const seen: Report[] = [];
    await outbox.deliverReports(async (r) => (seen.push(r), {}), async () => {});
    return seen;
  };
  return { db, clock, outbox, reports };
}
const message = (id: string) => ({ id, to: "+243991234567", body: `body ${id}` });

test("sends in order, once each, and reports it", async () => {
  const { outbox, reports } = setup();
  outbox.add(message("a"));
  outbox.add(message("b"));
  outbox.add(message("a"));
  const sent: string[] = [];
  for (let i = 0; i < 3; i++) await outbox.sendNext(async (m) => (sent.push(m.id), "sent"));
  assert.deepEqual(sent, ["a", "b"]);
  assert.deepEqual(await reports(), [{ type: "sent", id: "a" }, { type: "sent", id: "b" }]);
  assert.deepEqual(await reports(), []);
});

test("gives up after an hour without sending", async () => {
  const { outbox, clock, reports } = setup();
  outbox.add(message("a"));
  clock.now += MAX_AGE_MS + 1;
  await outbox.sendNext(async () => assert.fail("too old to send"));
  assert.deepEqual(await reports(), [{ type: "failed", id: "a", reason: "expired" }]);
});

test("reports failures, but stays silent when it can't tell", async () => {
  const { outbox, reports } = setup();
  for (const id of ["a", "b", "c"]) outbox.add(message(id));
  await outbox.sendNext(async () => "not_on_whatsapp");
  await outbox.sendNext(async () => { throw new Error("boom"); });
  await outbox.sendNext(async () => "unknown");
  assert.deepEqual(await reports(), [
    { type: "failed", id: "a", reason: "not_on_whatsapp" },
    { type: "failed", id: "b", reason: "send_failed" },
  ]);
});

test("never resends a message that was cut off by a restart", async () => {
  const { db, clock, outbox } = setup();
  outbox.add(message("a"));
  void outbox.sendNext(() => new Promise(() => {}));
  await new Outbox(db, () => clock.now).sendNext(async () => assert.fail("may already have gone out"));
});

test("stops at the daily limit", async () => {
  const { outbox, reports } = setup();
  for (let i = 0; i < 201; i++) outbox.add(message(String(i)));
  for (let i = 0; i < 201; i++) await outbox.sendNext(async () => "sent");
  assert.equal(outbox.counts().sentToday, 200);
  for (let i = 0; i < 4; i++) await reports();
  assert.deepEqual(await reports(), [{ type: "failed", id: "200", reason: "daily_limit" }]);
});

test("keeps reports until the site takes them, and passes on its reply", async () => {
  const { outbox } = setup();
  outbox.report({ type: "stop", phone: "+243991234567" }, "chat-1");
  await assert.rejects(outbox.deliverReports(async () => { throw new Error("down"); }, async () => {}));
  const replies: string[][] = [];
  await outbox.deliverReports(async () => ({ reply: "Done" }), async (...r) => void replies.push(r));
  assert.deepEqual(replies, [["chat-1", "Done"]]);
});

test("recognises STOP only on its own", () => {
  for (const yes of ["STOP", "stop.", " Arrêt ", "ARRET", "arrêter !"]) assert.ok(isStop(yes), yes);
  for (const no of ["please stop by", "", null, "stopper", "don't stop"]) assert.ok(!isStop(no), String(no));
});
