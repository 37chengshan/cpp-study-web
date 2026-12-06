import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const checkPages = process.argv.includes('--check-pages');
const distDir = join(process.cwd(), 'dist');
const assetsDir = join(distDir, 'assets');

function fail(message) {
  console.error(`❌ [verify-dist] ${message}`);
  process.exit(1);
}

if (!existsSync(distDir)) fail('Missing dist/ directory.');
if (!existsSync(join(distDir, 'index.html'))) fail('Missing dist/index.html.');
if (!existsSync(assetsDir)) fail('Missing dist/assets/ directory.');

if (checkPages) {
  if (!existsSync(join(distDir, '404.html'))) fail('Missing dist/404.html for GitHub Pages SPA fallback.');
  if (!existsSync(join(distDir, '.nojekyll'))) fail('Missing dist/.nojekyll for GitHub Pages.');
}

const indexHtml = readFileSync(join(distDir, 'index.html'), 'utf8');
for (const forbidden of ['supabase-', 'gsap-', 'questions-']) {
  if (indexHtml.includes(forbidden)) {
    fail(`dist/index.html eagerly preloads deferred chunk "${forbidden}".`);
  }
}

const assetFiles = readdirSync(assetsDir).sort();
const legacyWoff = assetFiles.filter((f) => f.endsWith('.woff'));
if (legacyWoff.length > 0) {
  fail(`Found redundant legacy .woff font files in dist/assets/: ${legacyWoff.join(', ')}`);
}

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

const rows = [];
let totalRaw = 0;
let totalGzip = 0;
let jsRaw = 0;
let jsGzip = 0;
let cssRaw = 0;
let cssGzip = 0;
let fontRaw = 0;

for (const name of assetFiles) {
  const fullPath = join(assetsDir, name);
  const st = statSync(fullPath);
  if (!st.isFile()) continue;
  const buf = readFileSync(fullPath);
  const raw = buf.byteLength;
  const gz = name.endsWith('.woff2') ? raw : gzipSync(buf, { level: 9 }).byteLength;
  totalRaw += raw;
  totalGzip += gz;
  if (name.endsWith('.js')) {
    jsRaw += raw;
    jsGzip += gz;
  } else if (name.endsWith('.css')) {
    cssRaw += raw;
    cssGzip += gz;
  } else if (name.endsWith('.woff2')) {
    fontRaw += raw;
  }
  rows.push({ name, raw, gz });
}

rows.sort((a, b) => b.gz - a.gz);

const entryChunk = rows.find((r) => /^index-[A-Za-z0-9_-]+\.js$/.test(r.name));
if (!entryChunk) fail('Could not locate main index-*.js entry chunk in dist/assets/.');
if (entryChunk.gz > 65 * 1024) {
  fail(`Main entry chunk ${entryChunk.name} exceeded 65 KB gzip budget (${formatKB(entryChunk.gz)}).`);
}

const topRows = rows.slice(0, 12);
const summaryLines = [
  '### ⚡ Build Artifact & Bundle Budget Report',
  '',
  `- **Total Assets**: ${rows.length} files (${formatKB(totalRaw)} raw / **${formatKB(totalGzip)}** compressed)`,
  `- **JavaScript**: ${formatKB(jsRaw)} raw / **${formatKB(jsGzip)}** gzip`,
  `- **CSS**: ${formatKB(cssRaw)} raw / **${formatKB(cssGzip)}** gzip`,
  `- **WOFF2 Fonts**: ${formatKB(fontRaw)} (0 legacy \`.woff\` files)`,
  `- **Entry Chunk (\`${entryChunk.name}\`)**: ${formatKB(entryChunk.raw)} raw / **${formatKB(entryChunk.gz)}** gzip (budget ≤ 65.0 KB)`,
  '',
  '| Chunk / Asset | Raw Size | Gzip / Transfer |',
  '| :--- | ---: | ---: |',
  ...topRows.map((r) => `| \`${r.name}\` | ${formatKB(r.raw)} | ${formatKB(r.gz)} |`),
  '',
];

const report = summaryLines.join('\n');
console.log(report);

if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`, 'utf8');
}
