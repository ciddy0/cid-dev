import assert from "node:assert/strict";
import { test } from "node:test";
import { AGAIN, MANY, QUIET, RETRY, due } from "../worker/dial.js";

const feed = (more) => ({
  socket: null,
  tried: 0,
  calls: 0,
  heard: 0,
  ...more,
});

test("a feed never rung, or hung up on, is rung at once", () => {
  assert.ok(due(feed(), 1000));
});

test("until a call talks there is another every few seconds", () => {
  const silent = feed({ tried: 1000, calls: 1 });
  assert.ok(!due(silent, 1000 + AGAIN - 1));
  assert.ok(due(silent, 1000 + AGAIN));
});

test("after many calls with no luck they slow down", () => {
  const dead = feed({ tried: 1000, calls: MANY });
  assert.ok(!due(dead, 1000 + RETRY - 1));
  assert.ok(due(dead, 1000 + RETRY));
});

test("a feed that talks is left alone until it goes quiet or hangs up", () => {
  const on = feed({ socket: { readyState: 1 }, tried: 1000, heard: 1500 });
  assert.ok(!due(on, 1500 + QUIET - 1));
  assert.ok(due(on, 1500 + QUIET));
  assert.ok(due({ ...on, socket: { readyState: 3 } }, 1501));
});
