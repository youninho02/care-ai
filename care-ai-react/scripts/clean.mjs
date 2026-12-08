import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.resolve(root, 'dist');
if (path.dirname(target) !== root) throw new Error('Invalid build directory');
fs.rmSync(target, { recursive: true, force: true });
