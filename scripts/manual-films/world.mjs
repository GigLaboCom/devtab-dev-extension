// The demo world of the manual films as data: world.yaml.

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

export const WORLD = parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'world.yaml'), 'utf8'));
