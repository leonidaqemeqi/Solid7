import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { appIcons } from '../src/app/shared/ui/app-icon/icon-registry.ts';

const collectionDirectory = process.argv[2];
if (!collectionDirectory) {
  throw new Error('Usage: node scripts/sync-icons.mjs <unpacked Iconify collections directory>');
}

const identifiers = [...new Set(Object.values(appIcons))].sort();
const prefixes = [...new Set(identifiers.map((id) => id.split(':')[0]))];

for (const prefix of prefixes) {
  const source = JSON.parse(
    await readFile(join(collectionDirectory, prefix, 'package', 'icons.json'), 'utf8'),
  );
  if (source.prefix !== prefix) throw new Error(`Unexpected source collection: ${source.prefix}`);

  const destination = join('public', 'icons', prefix);
  await mkdir(destination, { recursive: true });

  for (const identifier of identifiers.filter((id) => id.startsWith(prefix + ':'))) {
    const name = identifier.split(':')[1];
    if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`Invalid icon name: ${identifier}`);

    const icon = source.icons[name];
    if (!icon) throw new Error(`Missing canonical icon: ${identifier}`);

    const viewBox = [
      icon.left ?? source.left ?? 0,
      icon.top ?? source.top ?? 0,
      icon.width ?? source.width ?? 16,
      icon.height ?? source.height ?? 16,
    ].join(' ');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><symbol id="icon" viewBox="${viewBox}">${icon.body}</symbol></svg>\n`;
    await writeFile(join(destination, name + '.svg'), svg);
  }
}
console.log(`Generated ${identifiers.length} local SVG icons.`);
