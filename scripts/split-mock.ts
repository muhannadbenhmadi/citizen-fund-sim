// FUNDSIM_01 - splits the approved mock into starting files, by markers, without retyping.
// Usage: node --import tsx scripts/split-mock.ts <output folder>. logic.js is final; the other three were then ported by hand.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const MOCK = '.claude/skills/hrapp-screen-mockup/examples/pwa-demo.html';
const out = process.argv[2];
if (!out) throw new Error('output folder required');
mkdirSync(out, { recursive: true });

const html = readFileSync(MOCK, 'utf8').replaceAll('\r\n', '\n');
const cut = (from: string, to: string) => {
  const a = html.indexOf(from), b = html.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('marker missing: ' + from);
  return html.slice(a, b + to.length);
};

const logic = cut('/*LOGIC-START*/', '/*LOGIC-END*/');
const names = [...logic.matchAll(/^(?:const|function) (\w+)/gm)].map(m => m[1]);
writeFileSync(join(out, 'logic.js'),
  '// FUNDSIM_01 - the mock\'s tested cycle logic, byte for byte between the markers (scripts/split-mock.ts). Do not edit.\n' +
  logic + '\nexport { ' + names.join(', ') + ' };\n');

const styles = [...html.matchAll(/<style>\n([\s\S]*?)<\/style>/g)].map(m => m[1]);
if (styles.length !== 3) throw new Error('expected 3 style blocks, found ' + styles.length);
writeFileSync(join(out, 'app.css'), '/* FUNDSIM_01 - the mock\'s three style blocks, moved unchanged and in order. */\n' + styles.join(''));

writeFileSync(join(out, 'sprite.svg.html'), cut('<svg width="0" height="0"', '</defs></svg>') + '\n');
writeFileSync(join(out, 'ui-layer.js'), html.slice(html.indexOf('/*LOGIC-END*/') + 14, html.lastIndexOf('</script>')));
console.log('split ok; exports:', names.join(' '));
