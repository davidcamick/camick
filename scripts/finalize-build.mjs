import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// GitHub Pages has no SPA rewrite rule. Real route directories let these
// entry points return the application with a successful HTTP response.
export const STATIC_ROUTES = Object.freeze([
  'events',
  'sports',
  'other',
  'about',
  'contact',
  'resume',
  'video',
  'links',
  'my-list',
  'search',
]);

/**
 * Add static entry points to an already-built site. Asset paths in index.html
 * must be root-relative, as configured by Vite's base: '/'. No source files or
 * existing assets are removed. Unknown routes receive the same app in 404.html
 * so the application can render its own not-found view.
 */
export async function finalizeBuild(
  buildDirectory = resolve('dist'),
  { publicDirectory = join(dirname(resolve(buildDirectory)), 'public') } = {},
) {
  const outputDirectory = resolve(buildDirectory);
  const entryPath = join(outputDirectory, 'index.html');
  let entry;
  try {
    entry = await readFile(entryPath);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR' || error.code === 'EISDIR') {
      throw new Error(`Cannot finalize build: ${entryPath} is missing or is not a readable file. Run the Vite build first.`, { cause: error });
    }
    throw error;
  }

  // Vite normally copies this itself. Retain that copy when there is no source
  // CNAME; otherwise copy the exact public file, including its trailing newline.
  let cname = null;
  try {
    cname = await readFile(join(publicDirectory, 'CNAME'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  for (const route of STATIC_ROUTES) {
    const routeDirectory = join(outputDirectory, route);
    await mkdir(routeDirectory, { recursive: true });
    await writeFile(join(routeDirectory, 'index.html'), entry);
  }
  await writeFile(join(outputDirectory, '404.html'), entry);
  if (cname !== null) await writeFile(join(outputDirectory, 'CNAME'), cname);

  return { outputDirectory, routes: [...STATIC_ROUTES], cnameCopied: cname !== null };
}

const invokedAsScript = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedAsScript) {
  try {
    const result = await finalizeBuild(process.argv[2] || 'dist');
    console.log(`Prepared ${result.routes.length} route entry points and 404.html in ${result.outputDirectory}.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
