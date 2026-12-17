// Contrat commun à tous les jeux basés sur une grille de sudoku (killer aujourd'hui, d'autres plus tard).
// Un nouveau jeu = un dossier src/games/<jeu>/ qui fournit une GameDefinition ; la grille, le pavé,
// le chrono, le thème et le compte en ligne sont partagés.
export interface GameDefinition<Level extends string, Puzzle, Hint> {
  id: string;                    // identifiant stable (clés de sauvegarde, routes du serveur)
  name: string;
  levels: readonly Level[];
  levelNames: Record<Level, string>;
  /** Grille aléatoire, ou reproductible avec une graine (grille du jour identique pour tous). */
  generate(level: Level, seed?: number | null): Puzzle;
  /** Aide au raisonnement pour l'état courant. */
  hint?(puzzle: Puzzle, values: number[]): Hint[];
}
