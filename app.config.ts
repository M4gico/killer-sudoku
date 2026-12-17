// Complète app.json. EXPO_BASE_URL : sous-chemin du site web publié (GitHub Pages : /killer-sudoku).
// Vide en développement, pour que le serveur local reste à la racine.
import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  experiments: { ...config.experiments, baseUrl: process.env.EXPO_BASE_URL || undefined }
});
