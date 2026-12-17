// Fabrique les indices de référence à partir de l'ANCIEN moteur d'indices (index.html), pour vérifier
// que le moteur porté (src/games/killer/hints.ts) donne exactement les mêmes étapes et les mêmes textes.
// À lancer tant que index.html existe : node scripts/make-hint-fixtures.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); if (a < 0 || b < 0) throw new Error('Introuvable : ' + from); return html.slice(a, b); };
const tables = cut('const ROWOF = i =>', 'const LEVEL_NAMES');
const engine = cut("const bitD = d => 1 << (d - 1);", 'let H = null;');
const makeHint = new Function('G', 'cageOf', tables + engine + '\nreturn buildHint();');

const puzzles = JSON.parse(readFileSync(new URL('../src/games/killer/__fixtures__/legacy-puzzles.json', import.meta.url), 'utf8'));
// Pour chaque grille : on la résout en suivant les indices (chaque indice place un chiffre), et on garde
// l'indice de chaque état traversé ; plus un état avec une erreur.
const out = [];
for (const [key, p] of Object.entries(puzzles)) {
  const cageOf = new Int16Array(81);
  p.cages.forEach((cg, k) => cg.cells.forEach(i => (cageOf[i] = k)));
  const hint = values => makeHint({ cages: p.cages, values, solution: p.solution }, cageOf);
  const values = p.givens.slice();
  for (let n = 0; n < 81; n++) {
    const steps = hint(values.slice());
    out.push({ key, values: values.slice(), steps });
    const last = steps[steps.length - 1];
    if (last.cell == null) {   // pas de déduction trouvée : on place la case suivante de la solution
      const i = values.findIndex(v => !v);
      if (i < 0) break;
      values[i] = p.solution[i];
    } else values[last.cell] = last.digit;
    if (values.every(v => v)) break;
  }
  const wrong = p.givens.slice();
  const e = wrong.findIndex(v => !v);
  wrong[e] = (p.solution[e] % 9) + 1;
  out.push({ key, values: wrong, steps: hint(wrong) });
}
writeFileSync(new URL('../src/games/killer/__fixtures__/legacy-hints.json', import.meta.url), JSON.stringify(out));
console.log(out.length + ' indices de référence');
