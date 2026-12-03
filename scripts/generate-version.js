/**
 * Genera src/environments/version.ts con la versión del package.json,
 * la fecha de compilación y el commit actual.
 *
 * Se ejecuta automáticamente antes de `npm start`, `npm run build`,
 * `ionic serve` e `ionic build` (ver "scripts" en package.json).
 * El archivo generado está en .gitignore: no hay que editarlo a mano.
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

function getCommit() {
  // En GitHub Actions viene en la variable GITHUB_SHA.
  if (process.env.GITHUB_SHA) {
    return process.env.GITHUB_SHA.substring(0, 7);
  }
  try {
    return execSync('git rev-parse --short HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'local';
  }
}

// Rama que se despliega a producción (ver .github/workflows/firebase-hosting-merge.yml).
// En los builds de esta rama no se muestran la fecha de compilación ni el commit.
const PRODUCTION_BRANCH = 'PWA/Release1.1';

function getBranch() {
  // En GitHub Actions: GITHUB_HEAD_REF en los PR, GITHUB_REF_NAME en los push.
  if (process.env.GITHUB_HEAD_REF) {
    return process.env.GITHUB_HEAD_REF;
  }
  if (process.env.GITHUB_REF_NAME) {
    return process.env.GITHUB_REF_NAME;
  }
  try {
    return execSync('git rev-parse --abbrev-ref HEAD', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return 'local';
  }
}

const branch = getBranch();

const info = {
  version: pkg.version,
  buildDate: new Date().toISOString(),
  commit: getCommit(),
  showBuildDetails: branch !== PRODUCTION_BRANCH,
};

const target = path.join(root, 'src', 'environments', 'version.ts');
const content =
  '// Archivo generado automáticamente por scripts/generate-version.js. No editar.\n' +
  `export const versionInfo = ${JSON.stringify(info, null, 2)};\n`;

fs.writeFileSync(target, content, 'utf8');
console.log(`[version] v${info.version} · rama ${branch} · commit ${info.commit} · detalles de build: ${info.showBuildDetails ? 'visibles' : 'ocultos'}`);
