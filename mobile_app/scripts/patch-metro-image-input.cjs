const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

// Expo SDK 54's Metro passes filenames to image-size 1.x. The patched
// image-size 2.x accepts bytes. Preserve the old bounded header read for files.
const original = /const isImageInput = assetInfo\.files\[0\]\.includes\("\.zip\/"\)\s*\? _fs\.default\.readFileSync\(assetInfo\.files\[0\]\)\s*:\s*assetInfo\.files\[0\];/;
const marker = 'const isImageInput = isImage ? readAssetImageHeader(assetInfo.files[0]) : null;';
const helper = `function readAssetImageHeader(filename) {
  const filesystem = _fs.default;
  const fd = filesystem.openSync(filename, "r");
  try {
    const header = Buffer.allocUnsafe(Math.min(filesystem.fstatSync(fd).size, 512 * 1024));
    let total = 0;
    while (total < header.length) {
      const read = filesystem.readSync(fd, header, total, header.length - total, total);
      if (read === 0) break;
      total += read;
    }
    return header.subarray(0, total);
  } finally {
    filesystem.closeSync(fd);
  }
}
`;

const expoMetro = createRequire(require.resolve('@expo/metro/package.json'));
const manifests = new Set([require.resolve('metro/package.json'), expoMetro.resolve('metro/package.json')]);
const patches = [];
for (const manifest of manifests) {
  const { version } = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  if (!['0.83.3', '0.83.7'].includes(version)) {
    throw new Error(`Review the image-size compatibility patch for Metro ${version}.`);
  }
  const target = path.join(path.dirname(manifest), 'src', 'Assets.js');
  const source = fs.readFileSync(target, 'utf8');
  if (source.includes(marker) && source.includes(helper)) continue;
  const matches = source.match(new RegExp(original.source, 'g')) ?? [];
  if (matches.length !== 1 || !source.includes('async function getAssetData(')) {
    throw new Error(`Unexpected Metro Assets.js layout for ${version}.`);
  }
  const updated = source.replace(original, marker)
    .replace('async function getAssetData(', helper + 'async function getAssetData(');
  patches.push({ target, updated, version });
}
for (const { target, updated, version } of patches) {
  fs.writeFileSync(target, updated);
  console.log(`Enabled image-size 2.x buffer input for Metro ${version}.`);
}
