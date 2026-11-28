import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'assets', 'physics_math', 'reference_frame');
const workRoot = path.join(root, 'tmp', 'reference_frame_math');
const equations = {
  ground: String.raw`\vec{r}_{A/O}`,
  train: String.raw`\vec{r}_{A/O'}`,
};
await fs.mkdir(output, { recursive: true });
for (const [name, equation] of Object.entries(equations)) {
  const work = path.join(workRoot, name);
  await fs.mkdir(work, { recursive: true });
  await fs.writeFile(path.join(work, 'formula.tex'), String.raw`\documentclass{article}
\usepackage{amsmath,amssymb,bm}
\pagestyle{empty}
\begin{document}
\huge
\[${equation}\]
\end{document}
`, 'utf8');
  execFileSync('C:/texlive/2026/bin/windows/latex.exe', ['-interaction=nonstopmode', '-halt-on-error', '-no-shell-escape', 'formula.tex'], { cwd: work, stdio: 'pipe' });
  execFileSync('C:/texlive/2026/bin/windows/dvisvgm.exe', ['--no-fonts', '--exact-bbox', '--page=1', '--output=equation.svg', 'formula.dvi'], { cwd: work, stdio: 'pipe' });
  const svg = (await fs.readFile(path.join(work, 'equation.svg'), 'utf8'))
    .replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '').trim();
  if (!/^<svg\b/.test(svg) || /<image\b|<foreignObject\b/.test(svg)) throw new Error(`Invalid vector formula: ${name}`);
  await fs.writeFile(path.join(output, `${name}.svg`), `${svg}\n`, 'utf8');
  console.log(`Compiled ${name}: ${equation}`);
}
