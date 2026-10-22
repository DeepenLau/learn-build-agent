import { build } from 'esbuild';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, posix } from 'node:path';

const require = createRequire(import.meta.url);
const root = dirname(require.resolve('zod/v3'));
const result = await build({
  stdin: { contents: 'import { z } from "zod/v3"; globalThis.__courseZod = z;', resolveDir: process.cwd() },
  bundle: true, write: false, format: 'iife', platform: 'neutral', minify: true,
});
// Preserve the package's own declarations in Monaco, including inferred object types.
const modules = [];
for (const file of (await readdir(root, { recursive: true })).filter(file => file.endsWith('.d.ts')).sort()) {
  const name = `zod/v3/${file.slice(0, -5)}`;
  const source = (await readFile(`${root}/${file}`, 'utf8'))
    .replace(/(["'])(\.[^"']+)\.js\1/g, (_, quote, path) => `${quote}${posix.normalize(posix.join(posix.dirname(name), path))}${quote}`)
    .replace(/\bdeclare /g, '');
  modules.push(`declare module "${name}" {\n${source}\n}`);
}
modules.push('declare module "zod/v3" { export * from "zod/v3/index"; }');
modules.push('declare module "zod" { export * from "zod/v3/index"; export { default } from "zod/v3/index"; }');
await mkdir('src/lib/execution/generated', { recursive: true });
await writeFile('src/lib/execution/generated/zod-source.ts', `// Generated from the locked Zod package by prepare-zod.mjs.\nexport const zodSource = ${JSON.stringify(result.outputFiles[0].text)};\n`);
await writeFile('src/lib/execution/generated/zod-declarations.ts', `// Generated from the locked Zod declarations by prepare-zod.mjs.\nexport const zodDeclarations = ${JSON.stringify(modules.join('\n'))};\n`);
