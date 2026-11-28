// Format conversion only. Existing SVG geometry is not altered.
import { createRequire } from 'node:module';
import path from 'node:path';
const [runtimeModules, source, output] = process.argv.slice(2);
if (!runtimeModules || !source || !output) throw new Error('runtime module directory, source and output required');
const require = createRequire(path.join(runtimeModules, '__svg_conversion__.cjs'));
const sharp = require('sharp');
await sharp(source).png().toFile(output);
console.log(output);
