import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = resolve(root, 'ActiveMind.html');
const webSource = resolve(root, 'src', 'index.html');

await mkdir(dirname(webSource), { recursive: true });
const html = await readFile(source, 'utf8');
await writeFile(webSource, html.replace('</body>', '<script type="module" src="./native.js"></script>\n</body>'));
