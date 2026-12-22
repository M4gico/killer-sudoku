import { Platform } from 'react-native';

// Adresse du Worker Cloudflare (server/worker.js), sans /api. Vide = jeu uniquement hors ligne.
const PROD_URL = 'https://killer-sudoku.magico-binner.workers.dev/';

// Le web en développement utilise l'API locale (npm run api) : base de test, la production refuse localhost.
// Les apps Android / iOS gardent l'API en ligne : sur un téléphone, localhost n'est pas le PC.
export const LOCAL_API = __DEV__ && Platform.OS === 'web';   // aussi : routes de test de server/dev.js disponibles
export const API_URL = LOCAL_API ? 'http://localhost:8787' : PROD_URL;
