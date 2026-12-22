import { test } from "node:test";
import assert from "node:assert/strict";
import { oscillator } from "./physics.mjs";
function near(actual, expected) {
  assert(Math.abs(actual - expected) < 1e-7, actual + " != " + expected);
}
for (const damping of [0, 0.12, 1, 1.6]) {
  test("Release, energy and derivatives at damping ratio " + damping, () => {
    const { state, nextStop } = oscillator(0.35, 4, damping);
    near(state(0).x, 0.35);
    near(state(0).v, 0);
    near(state(0).a, -5.6);
    let energy = Infinity;
    for (let i = 0; i < 500; i++) {
      const t = i / 100,
        h = 1e-6;
      const { x, v, a } = state(t);
      near((state(t + h).x - state(t - h).x) / (2 * h), v);
      near((state(t + h).v - state(t - h).v) / (2 * h), a);
      const e = v * v + 16 * x * x;
      assert(e <= energy + 1e-10);
      if (!damping) near(e, 16 * 0.35 * 0.35);
      energy = e;
      if (damping >= 1) assert(x >= 0);
    }
    for (const kind of ["zero", "extreme"]) {
      let t = 0;
      for (let i = 0; i < 4; i++) {
        const next = nextStop(t, kind);
        if (damping >= 1) {
          assert.equal(next, Infinity);
          break;
        }
        assert(next > t);
        near(state(next)[kind === "zero" ? "x" : "v"], 0);
        t = next;
      }
    }
  });
}
