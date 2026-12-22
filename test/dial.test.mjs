import assert from "node:assert/strict";
import { test } from "node:test";
import { MUTE, QUIET, RETRY, due } from "../worker/dial.js";

const feed = (state, tried, heard = 0) => ({
  socket: state == null ? null : { readyState: state },
  tried,
  heard,
});

test("a feed never rung, or hung up on, is rung at once", () => {
  assert.ok(due(feed(null, 0), 1000));
});

test("a refused call waits before the next", () => {
  assert.ok(!due(feed(3, 1000), 1000 + RETRY - 1));
  assert.ok(due(feed(3, 1000), 1000 + RETRY));
});

test("a feed that picks up and says nothing is redialled", () => {
  for (const state of [0, 1]) {
    assert.ok(!due(feed(state, 1000), 1000 + MUTE - 1));
    assert.ok(due(feed(state, 1000), 1000 + MUTE));
  }
});

test("a feed that talks is left alone until it goes quiet", () => {
  assert.ok(!due(feed(1, 1000, 1500), 1500 + QUIET - 1));
  assert.ok(due(feed(1, 1000, 1500), 1500 + QUIET));
});
