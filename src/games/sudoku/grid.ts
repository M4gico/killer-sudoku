// Géométrie d'une grille 9×9 et tables communes à tous les jeux de type sudoku.
// Cases numérotées de 0 à 80, ligne par ligne. Un « masque » est un entier de 9 bits : bit d-1 = chiffre d.

export const SIZE = 9;
export const CELLS = 81;

export const rowOf = (i: number) => (i / 9) | 0;
export const colOf = (i: number) => i % 9;
export const boxOf = (i: number) => ((i / 27) | 0) * 3 + (((i % 9) / 3) | 0);

export const RO = new Uint8Array(81);
export const CO = new Uint8Array(81);
export const BO = new Uint8Array(81);
for (let i = 0; i < 81; i++) { RO[i] = rowOf(i); CO[i] = colOf(i); BO[i] = boxOf(i); }

/** 27 unités, dans l'ordre ligne u, colonne u, bloc u pour u = 0..8 (le bloc b est UNITS[b * 3 + 2]). */
export const UNITS: number[][] = [];
for (let u = 0; u < 9; u++) {
  const r: number[] = [], c: number[] = [], b: number[] = [];
  for (let i = 0; i < 81; i++) { if (RO[i] === u) r.push(i); if (CO[i] === u) c.push(i); if (BO[i] === u) b.push(i); }
  UNITS.push(r, c, b);
}

/** Voisins orthogonaux (haut, bas, gauche, droite), dans cet ordre. */
export const NB: number[][] = [];
for (let i = 0; i < 81; i++) {
  const a: number[] = [];
  if (RO[i] > 0) a.push(i - 9);
  if (RO[i] < 8) a.push(i + 9);
  if (CO[i] > 0) a.push(i - 1);
  if (CO[i] < 8) a.push(i + 1);
  NB.push(a);
}

/** Cases qui partagent une ligne, une colonne ou un bloc avec i. */
export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) =>
  [...Array(81).keys()].filter(j => j !== i && (RO[j] === RO[i] || CO[j] === CO[i] || BO[j] === BO[i])));

/** POP[m] = nombre de chiffres du masque, MSUM[m] = leur somme. */
export const POP = new Uint8Array(512);
export const MSUM = new Uint8Array(512);
for (let m = 0; m < 512; m++) {
  let p = 0, s = 0;
  for (let d = 0; d < 9; d++) if ((m >> d) & 1) { p++; s += d + 1; }
  POP[m] = p; MSUM[m] = s;
}

/** COMBOS[k][s] = masques de k chiffres distincts dont la somme vaut s. */
export const COMBOS: number[][][] = [];
for (let k = 0; k <= 9; k++) { const a: number[][] = []; for (let s = 0; s <= 45; s++) a.push([]); COMBOS.push(a); }
for (let m = 1; m < 512; m++) COMBOS[POP[m]][MSUM[m]].push(m);

export const digitsOf = (m: number) => { const a: number[] = []; for (let d = 0; d < 9; d++) if ((m >> d) & 1) a.push(d + 1); return a; };
export const bitOf = (d: number) => 1 << (d - 1);
