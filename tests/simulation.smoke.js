const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const gradient = { addColorStop() {} };
const ctx = new Proxy({}, {
  get(target, prop) {
    if (prop === 'createRadialGradient') return () => gradient;
    if (!(prop in target)) target[prop] = () => {};
    return target[prop];
  },
  set(target, prop, value) {
    target[prop] = value;
    return true;
  }
});

let frameCallback;
const listeners = {};
const canvas = {
  width: 960,
  height: 600,
  getContext: () => ctx,
  addEventListener: (event, callback) => { listeners[event] = callback; },
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600 })
};
const triggerBtn = {
  disabled: false,
  addEventListener: (event, callback) => { listeners.trigger = callback; }
};
const resetBtn = {
  addEventListener: (event, callback) => { listeners.reset = callback; }
};
const statusEl = { textContent: '' };
const powerButtons = [1, 2, 3].map(power => ({
  dataset: { power: String(power) },
  classList: { toggle() {} },
  setAttribute() {},
  addEventListener(event, callback) { listeners[`power${power}`] = callback; }
}));

const context = {
  document: {
    getElementById: id => ({ cityCanvas: canvas, triggerBtn, resetBtn, simStatus: statusEl })[id],
    querySelectorAll: () => powerButtons
  },
  requestAnimationFrame: callback => { frameCallback = callback; },
  performance: { now: () => 0 },
  console
};

vm.createContext(context);
vm.runInContext(fs.readFileSync('simulation.js', 'utf8'), context, { filename: 'simulation.js' });

assert.equal(typeof frameCallback, 'function');
frameCallback(0);

listeners.power3();
assert.match(statusEl.textContent, /Puissance forte/);

listeners.pointerdown({ clientX: 120, clientY: 140 });
assert.match(statusEl.textContent, /Point d’impact défini/);

listeners.trigger();
assert.equal(triggerBtn.disabled, true);
frameCallback(100);
frameCallback(3000);
assert.equal(triggerBtn.disabled, false);
assert.match(statusEl.textContent, /Simulation terminée/);

listeners.reset();
frameCallback(3100);
assert.equal(triggerBtn.disabled, false);
assert.match(statusEl.textContent, /Prêt/);

console.log('Simulation smoke test passed.');
