// Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import module from '../dist/kabid-dice.mjs';

const need = createRequire(import.meta.url);
const builds = {
  source: need('../dist/kabid-dice.js'),
  minified: need('../dist/kabid-dice.min.js'),
  everything: need('../dist/kabid-dice.all.min.js'),
  module
};

// what is typed, how the kit writes it, lowest, highest, average
const rolls = [
  ['2d8 fire', '2d8 fire', 2, 16, 9],
  ['1d20+5', '1d20 + 5', 6, 25, 15.5],
  ['d8', '1d8', 1, 8, 4.5],
  ['1d20 adv', '2d20kh1', 1, 20, 13.825],
  ['4d6dl1', '4d6dl1', 3, 18, 15869 / 1296],
  ['2d6 slashing + 1d6 fire damage', '2d6 slashing + 1d6 fire', 3, 18, 10.5]
];

for (const [name, dice] of Object.entries(builds)) {
  test(`${name}: reads notation`, () => {
    for (const [typed, written, low, high, average] of rolls) {
      assert.equal(dice.parse(typed).notation, written);
      assert.equal(dice.min(typed), low);
      assert.equal(dice.max(typed), high);
      assert.ok(Math.abs(dice.average(typed) - average) < 1e-9, typed);
    }
  });

  test(`${name}: a wrong roll is a clear error`, async () => {
    for (const wrong of ['', 'frog', '2d6+', '2d6 frie', '0d6', '1001d6']) {
      assert.throws(() => dice.parse(wrong), dice.Error);
      await assert.rejects(dice.roll(wrong), dice.Error);
    }
  });

  test(`${name}: the dice add up to the total`, async () => {
    for (let i = 0; i < 200; i++) {
      const [typed, , low, high] = rolls[i % rolls.length];
      const result = await dice.roll(typed);
      const sum = result.dice.reduce(
        (total, die) => total + (die.kept ? die.sign * die.value : 0),
        result.modifier
      );
      assert.equal(result.total, sum);
      assert.ok(result.total >= low && result.total <= high);
    }
  });

  test(`${name}: a seed repeats a roll`, async () => {
    const values = async seed => (await dice.roll('50d100', { seed })).dice.map(die => die.value).join();
    assert.equal(await values('x'), await values('x'));
    assert.notEqual(await values('x'), await values('y'));
  });
}

test('all files are the same version', () => {
  assert.equal(new Set(Object.values(builds).map(dice => dice.version)).size, 1);
});

test('the hashes belong to the files, in integrity.json and in the README', () => {
  const file = name => readFileSync(new URL('../' + name, import.meta.url));
  const listed = JSON.parse(file('dist/integrity.json'));
  for (const [name, hash] of Object.entries(listed)) {
    assert.equal(
      hash,
      'sha384-' +
        createHash('sha384')
          .update(file('dist/' + name))
          .digest('base64'),
      name
    );
  }
  const lines = [
    ...file('README.md')
      .toString()
      .matchAll(/src="([^"]+)" integrity="([^"]+)"/g)
  ];
  assert.ok(lines.length > 0);
  for (const [, name, hash] of lines) assert.equal(hash, listed[name], name);
});

test('the old spelling of colorBlind still works', () => {
  for (const dice of Object.values(builds)) {
    assert.equal(dice.configure({ colourBlind: true }).colorBlind, true);
    assert.equal(dice.configure({ colorBlind: false }).colorBlind, false);
  }
});
