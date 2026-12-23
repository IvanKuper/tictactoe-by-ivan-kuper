// Run: node --test   (no packages needed: the page is replaced by a small stand-in)
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const code = fs.readFileSync(path.join(__dirname, "../app.js"), "utf8");

let focused;
const element = () => {
  const classes = new Set();
  return {
    on: {},
    dataset: {},
    classList: {
      add: (c) => classes.add(c),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
    },
    addEventListener(type, fn) { this.on[type] = fn; },
    setAttribute() {},
    focus() { focused = this; },
  };
};

function open(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const els = {};
  const get = (id) => (els[id] ??= element());
  const cells = Array.from({ length: 9 }, element);
  vm.runInNewContext(code, {
    document: {
      getElementById: get,
      querySelector: element,
      querySelectorAll: (q) => (q === "[data-cell]" ? cells : []),
    },
    setTimeout,
  });
  return { get, cells, play: (moves) => moves.forEach((i) => cells[i].on.click({ currentTarget: cells[i] })) };
}

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

test("every line wins for X and for O", (t) => {
  for (const line of LINES) {
    const other = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !line.includes(i));
    // three squares outside the line that are not a line themselves
    const spare = [[0, 1, 2], [0, 1, 3], [0, 2, 3]].map((p) => p.map((k) => other[k])).find((p) => !LINES.some((l) => l.every((i) => p.includes(i))));
    const x = open(t);
    x.play([line[0], spare[0], line[1], spare[1], line[2]]);
    assert.strictEqual(x.get("status").textContent, "X wins!", String(line));
    t.mock.timers.reset();
    const o = open(t);
    o.play([spare[0], line[0], spare[1], line[1], spare[2], line[2]]);
    assert.strictEqual(o.get("status").textContent, "O wins!", String(line));
    t.mock.timers.reset();
  }
});

test("a full board without a line is a draw, and a line on the last square is a win", (t) => {
  const g = open(t);
  g.play([0, 1, 2, 4, 3, 5, 7, 6, 8]);
  assert.strictEqual(g.get("status").textContent, "Draw!");
  t.mock.timers.reset();
  const w = open(t);
  w.play([0, 1, 2, 3, 4, 5, 7, 6, 8]);
  assert.strictEqual(w.get("status").textContent, "X wins!");
});

test("Play again puts the keyboard back on the board", (t) => {
  const g = open(t);
  g.play([0, 3, 1, 4, 2]);
  t.mock.timers.tick(700);
  assert.strictEqual(focused, g.get("restartButton"));
  g.get("restartButton").on.click();
  assert.strictEqual(focused, g.cells[0]);
});
