import { spawnSync } from 'node:child_process';
import { build } from 'vite';
import { normalizePagesBase } from './pages-plugin';

const args = process.argv.slice(2);
let base = process.env.PAGES_BASE_PATH || '/', outDir = 'dist-pages';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--base' && args[i + 1]) base = args[++i];
  else if (args[i] === '--outDir' && args[i + 1]) outDir = args[++i];
  else throw new Error(`Unknown/missing option: ${args[i]}. Use --base /repository/ --outDir dist-pages.`);
}
normalizePagesBase(base);
const mountainEnrichment = spawnSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/split-mountain-enrichment.ts'], {stdio: 'inherit'});
if (mountainEnrichment.status !== 0) process.exit(mountainEnrichment.status ?? 1);
const mountainPhotos = spawnSync(process.env.PYTHON || 'python3', ['scripts/mountain_photo_variants.py'], {stdio: 'inherit'});
if (mountainPhotos.status !== 0) process.exit(mountainPhotos.status ?? 1);
const onsenPhotos = spawnSync(process.env.PYTHON || 'python3', ['scripts/onsen_photo_variants.py'], {stdio: 'inherit'});
if (onsenPhotos.status !== 0) process.exit(onsenPhotos.status ?? 1);
const checked = spawnSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit'], {stdio: 'inherit'});
if (checked.status !== 0) process.exit(checked.status ?? 1);
const photos = spawnSync(process.execPath, ['scripts/prepare-article-photos.mjs'], {stdio: 'inherit'});
if (photos.status !== 0) process.exit(photos.status ?? 1);
process.env.PAGES_RELEASE = '1';
await build({base, build: {outDir, emptyOutDir: true}});
console.log(`Pages artifact: ${outDir}; URL base: ${base}; ${base}map/all?pref=13#main`);
