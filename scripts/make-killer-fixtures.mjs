// Fabrique les grilles de référence des tests à partir de l'ANCIEN générateur (index.html, entre
// /*GEN-START*/ et /*GEN-END*/). Sert à vérifier que le générateur porté en TypeScript donne exactement
// les mêmes grilles du jour. À lancer tant que index.html existe : node scripts/make-killer-fixtures.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const a = html.indexOf('/*GEN-START*/'), b = html.indexOf('/*GEN-END*/');
if (a < 0 || b < 0) throw new Error('Marqueurs GEN introuvables dans index.html');
const GEN = new Function(html.slice(a + 13, b) + '\nreturn GEN;')();

export const SEEDS = [1, 42, 20261217, 3735928559];
const LEVELS = ['easy', 'medium', 'hard', 'expert'];
const out = {};
for (const seed of SEEDS) for (const level of LEVELS) {
  const p = GEN(seed).generate(level);
  out[`${seed}-${level}`] = { level: p.level, solution: p.solution, cages: p.cages, givens: p.givens, attempts: p.attempts };
  console.log(seed, level, p.ms + ' ms', p.attempts + ' essai(s)');
}
writeFileSync(new URL('../src/games/killer/__fixtures__/legacy-puzzles.json', import.meta.url), JSON.stringify(out));
