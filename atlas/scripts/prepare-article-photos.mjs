import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HOSTS = new Set(['travel-navi.visit-hokkaido.jp', 'kanko-miyazaki.jp', 'www.kanko-miyazaki.jp', 'town.aya.miyazaki.jp', 'www.town.aya.miyazaki.jp', 'photo53.com', 'www.photo53.com']);
const DEPLOYED = 'https://cw91020251212.github.io/Japan-live-camera/atlas/photos/';
const MAX_BYTES = 20 * 1024 * 1024;
const TIMEOUT_MS = 15000;
class Unavailable extends Error {}

export function validateSource(source, deployed = false) {
  const url = new URL(source);
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !(HOSTS.has(url.hostname) || (deployed && url.href.startsWith(DEPLOYED)))) {
    throw new Error(`Unapproved photo origin: ${source}`);
  }
  return url;
}

export function validateManifest(rows) {
  if (!Array.isArray(rows)) throw new Error('Photo origins must be an array');
  const seen = new Set();
  for (const row of rows) {
    if (!row || typeof row.file !== 'string' || !/^article-(?:0[1-9]|[1-3][0-9]|4[0-7])-[a-f0-9]{12}\.(?:jpg|png|webp)$/.test(row.file) ||
        typeof row.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(row.sha256) || typeof row.source !== 'string' || seen.has(row.file)) {
      throw new Error('Invalid or duplicate photo origin entry');
    }
    validateSource(row.source);
    seen.add(row.file);
  }
  return rows;
}

export function verifyPhoto(bytes, row) {
  if (!bytes.length || bytes.length > MAX_BYTES) throw new Error(`Invalid photo size: ${row.file}`);
  const format = row.file.split('.').pop();
  const valid = format === 'jpg' ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
    : format === 'png' ? bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
    : bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
  if (!valid) throw new Error(`Incorrect image content: ${row.file}`);
  if (createHash('sha256').update(bytes).digest('hex') !== row.sha256) throw new Error(`Photo SHA-256 mismatch: ${row.file}`);
}

async function download(source, fetchImpl, deployed) {
  // One deadline covers redirects, headers and the entire streamed body.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let url = validateSource(source, deployed);
    for (let redirects = 0; redirects <= 3; redirects++) {
      const response = await fetchImpl(url.href, { redirect: 'manual', credentials: 'omit', signal: controller.signal });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        await response.body?.cancel();
        const location = response.headers.get('location');
        if (!location || redirects === 3) throw new Unavailable('Missing/excessive redirects');
        url = validateSource(new URL(location, url).href, deployed);
        continue;
      }
      if (!response.ok) {
        await response.body?.cancel();
        throw new Unavailable(`Photo origin returned HTTP ${response.status}`);
      }
      const length = Number(response.headers.get('content-length'));
      if (length > MAX_BYTES) {
        await response.body?.cancel();
        throw new Error('Photo exceeds byte limit');
      }
      if (!response.body) throw new Unavailable('Empty photo response');
      const chunks = []; let size = 0;
      for await (const chunk of response.body) {
        size += chunk.length;
        if (size > MAX_BYTES) throw new Error('Photo exceeds byte limit');
        chunks.push(Buffer.from(chunk));
      }
      return Buffer.concat(chunks);
    }
  } catch (error) {
    if (error instanceof TypeError || controller.signal.aborted) throw new Unavailable(`Photo request failed: ${error.message}`);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function prepareArticlePhotos({ root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), fetchImpl = globalThis.fetch, deployedFallback = false } = {}) {
  const rows = validateManifest(JSON.parse(await readFile(join(root, 'data/article-photo-origins.json'), 'utf8')));
  if (!rows.length) return;
  const directory = join(root, 'public/photos');
  await mkdir(directory, { recursive: true });
  // Refuse symlinked output directories as well as symlinked individual assets.
  for (const path of [join(root, 'public'), directory]) {
    if (!(await lstat(path)).isDirectory() || (await lstat(path)).isSymbolicLink()) throw new Error(`Unsafe photo directory: ${path}`);
  }
  for (const row of rows) {
    const target = join(directory, row.file);
    try {
      const stat = await lstat(target);
      if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`Unsafe photo file: ${row.file}`);
      verifyPhoto(await readFile(target), row);
      continue; // Verified local assets never cause requests.
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    let bytes;
    const sources = [row.source, ...(deployedFallback ? [DEPLOYED + row.file] : [])];
    for (const source of sources) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          bytes = await download(source, fetchImpl, source.startsWith(DEPLOYED));
          verifyPhoto(bytes, row); // Content/hash failures are fatal, never a fallback trigger.
          break;
        } catch (error) {
          if (!(error instanceof Unavailable)) throw error;
          if (attempt === 1 && source === sources.at(-1)) throw error;
          // Retry transient origin failures without hammering the source. A
          // content or hash failure remains fatal above and never reaches this
          // path; the delay only covers network/HTTP availability failures.
          await new Promise(resolve => setTimeout(resolve, 200 * (attempt + 1)));
        }
      }
      if (bytes) break;
    }
    const temporary = `${target}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, bytes, { flag: 'wx' });
      await rename(temporary, target);
    } finally {
      await unlink(temporary).catch(error => { if (error.code !== 'ENOENT') throw error; });
    }
    console.log(`Prepared verified article photo: ${row.file}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await prepareArticlePhotos({ deployedFallback: process.env.ARTICLE_PHOTO_DEPLOYED_FALLBACK === '1' });
}
