
const test = require('node:test');
const assert = require('node:assert/strict');
const { track, endpoint, stars } = require('../src/pet/core');
test('bottom taskbar overlaps only the feet and supports negative monitors', () => {
  const bounds = { x:-1920,y:0,width:1920,height:1080 };
  const area = { ...bounds, height:1040 };
  const rail = track({ bounds, workArea:area });
  assert.equal(rail.left,-1920);
  assert.equal(rail.right,-144);
  assert.equal(rail.floor+124,1062);
  const onBar = track({ bounds, workArea:area }, true);
  assert.equal(onBar.floor+124,1076);
  assert.equal(track({ bounds, workArea:bounds }, true).floor+124,1062+18);
});
test('endpoint supports Ollama native and OpenAI-compatible URLs', () => {
  assert.equal(endpoint('http://127.0.0.1:11434/api').pathname,'/api/chat');
  assert.equal(endpoint('https://example.com/v1/').pathname,'/v1/chat/completions');
  assert.equal(endpoint('http://localhost:11434').pathname,'/v1/chat/completions');
  assert.throws(() => endpoint('http://example.com/v1'));
});
test('license levels promote on the exact EXP thresholds', () => {
  assert.deepEqual([0,99,100,299,300].map(stars),[1,1,2,2,3]);
});

const { nen, cheers, pick, skins, modes, modePose, nextMode, fonts } = require('../src/pet/core');
test('every Nen type has a colour, water result and a distinct aura effect', () => {
  assert.equal(nen.length, 6);
  assert.equal(new Set(nen.map(type => type[3])).size, 6);
  for (const [name, color, effect] of nen) {
    assert.ok(name && effect);
    assert.match(color, /^#[0-9a-f]{6}$/i);
  }
});
test('mode button cycles through every mode and returns to roam', () => {
  const seen = [];
  let mode = 'roam';
  do { seen.push(mode); mode = nextMode(mode); } while (mode !== 'roam');
  assert.deepEqual(seen, Object.keys(modes));
  for (const id of seen) assert.ok(['roam','follow'].includes(id) || modePose[id], id);
});
test('each skin has encouragement lines and pick stays in range', () => {
  for (const id of Object.keys(skins)) assert.ok(cheers[id].length >= 3, id);
  assert.equal(pick(['a','b'], () => 0.999999), 'b');
  assert.equal(pick(['a','b'], () => 0), 'a');
});
test('fonts provide a label and a CSS family stack', () => {
  assert.ok(Object.hasOwn(fonts, 'anuphan'));
  for (const [label, family] of Object.values(fonts)) assert.ok(label && family.includes(','));
});
