import {readdir, stat} from 'node:fs/promises';
import {join, resolve} from 'node:path';

const root = resolve(process.argv[2] ?? '../dist/atlas/assets');
const warningBytes = 500 * 1024;
const files = (await readdir(root, {withFileTypes: true}))
  .filter(entry => entry.isFile() && /\.(?:js|css)$/.test(entry.name));
const sizes = await Promise.all(files.map(async entry => ({name: entry.name, bytes: (await stat(join(root, entry.name))).size})));
sizes.sort((a, b) => b.bytes - a.bytes);
console.log('Bundle budget report (warning-only; no deployment behavior change)');
for (const item of sizes.slice(0, 10)) {
  const status = item.bytes > warningBytes ? 'WARN' : 'OK';
  console.log(`${status}\t${(item.bytes / 1024).toFixed(1)} KiB\t${item.name}`);
}
const warnings = sizes.filter(item => item.bytes > warningBytes);
console.log(`Checked ${sizes.length} JS/CSS assets; ${warnings.length} exceed ${(warningBytes / 1024).toFixed(0)} KiB warning threshold.`);
