// FUNDSIM_01 - the logic, styles and sprite served by the app are the mock's own bytes (line endings normalised).
import test from 'node:test';
import assert from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const DIR = '.claude/skills/hrapp-screen-mockup/examples/';
const read = (p: string) => readFileSync(p, 'utf8').replaceAll('\r\n', '\n');
const block = (t: string) => t.split('/*LOGIC-START*/')[1]!.split('/*LOGIC-END*/')[0]!;
const sha = (t: string) => createHash('sha256').update(t).digest('hex');
const mock = read(DIR + 'pwa-demo.html');

test('2 logic block is byte-identical to the mock', t => {
  const a = sha(block(mock)), b = sha(block(read('public/logic.js')));
  t.diagnostic(`mock ${a}`); t.diagnostic(`app  ${b}`);
  assert.strictEqual(b, a);
});

test('1b the port keeps every assertion of the mock\'s test', t => {
  const count = (p: string) => read(p).match(/\bassert\.\w+\(/g)!.length;
  const before = count(DIR + 'pwa-demo.logic-test.js'), after = count('tests/logic.test.ts');
  t.diagnostic(`assertions before ${before}, after ${after}`);
  assert.strictEqual(after, before);
});

test('styles are carried over unchanged and in order', () => {
  const styles = [...mock.matchAll(/<style>\n([\s\S]*?)<\/style>/g)].map(m => m[1]).join('');
  assert.ok(read('public/app.css').includes(styles));
});
