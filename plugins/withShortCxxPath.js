const { withProjectBuildGradle } = require('expo/config-plugins');

// Windows limite les chemins à 260 caractères, et ceux de la compilation C++ les dépassent : ninja échoue
// (« Filename longer than 260 characters » ou « mkdir ... No such file or directory »). Deux réglages :
// - les fichiers intermédiaires vont dans un dossier court à la racine du disque (<disque>:\\.cxx) ;
// - Expo relève CMAKE_OBJECT_PATH_MAX à 1024 ; à 0, CMake garde sa limite de 250 et raccourcit lui-même
//   les noms trop longs.
// Sans effet hors de Windows, donc sur EAS.
const MARKER = '// withShortCxxPath';
const GRADLE = `${MARKER}
if (System.getProperty('os.name').startsWith('Windows')) {
  ext['expo.android.cmakeObjectPathMax'] = '0'
  def drive = rootDir.toPath().root.toString().replace('\\\\', '/')
  subprojects { subproject ->
    ['com.android.application', 'com.android.library'].each { id ->
      subproject.plugins.withId(id) {
        subproject.androidComponents.finalizeDsl { android ->
          android.externalNativeBuild.cmake.buildStagingDirectory = new File("\${drive}.cxx/\${subproject.name}")
        }
      }
    }
  }
}

`;

module.exports = (config) =>
  withProjectBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes(MARKER)) {
      // Avant les « apply plugin » : ceux-ci peuvent évaluer des sous-projets aussitôt.
      mod.modResults.contents = mod.modResults.contents.replace(/^apply plugin:/m, `${GRADLE}$&`);
    }
    return mod;
  });
