import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { finalizeBuild, STATIC_ROUTES } from '../scripts/finalize-build.mjs';

const scriptPath = fileURLToPath(new URL('../scripts/finalize-build.mjs', import.meta.url));
const appHtml = '<!doctype html><html><head><link rel="stylesheet" href="/assets/app-a1.css"></head><body><div id="root"></div><script type="module" src="/assets/app-b2.js"></script></body></html>\n';

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'camick-build-layout-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const dist = join(directory, 'dist');
  const publicDirectory = join(directory, 'public');
  await mkdir(dist);
  await mkdir(publicDirectory);
  return { directory, dist, publicDirectory };
}

test('all public routes and the fallback load the built app, preserving assets and the custom domain', async (t) => {
  const { dist, publicDirectory } = await fixture(t);
  await writeFile(join(dist, 'index.html'), appHtml);
  await mkdir(join(dist, 'assets'));
  await writeFile(join(dist, 'assets', 'app-b2.js'), 'window.appLoaded = true;');
  await writeFile(join(publicDirectory, 'CNAME'), 'camick.org\n');
  await writeFile(join(publicDirectory, 'source-only.txt'), 'Keep source files unchanged.');

  const result = await finalizeBuild(dist);

  assert.deepEqual(result.routes, ['events', 'sports', 'other', 'about', 'contact', 'resume', 'video', 'links', 'my-list', 'search']);
  for (const route of STATIC_ROUTES) {
    const routeHtml = await readFile(join(dist, route, 'index.html'), 'utf8');
    assert.equal(routeHtml, appHtml, `${route} must use the built entry without changing root asset URLs`);
  }
  assert.equal(await readFile(join(dist, '404.html'), 'utf8'), appHtml);
  assert.equal(await readFile(join(dist, 'CNAME'), 'utf8'), 'camick.org\n');
  assert.equal(await readFile(join(dist, 'assets', 'app-b2.js'), 'utf8'), 'window.appLoaded = true;');
  assert.equal(await readFile(join(publicDirectory, 'CNAME'), 'utf8'), 'camick.org\n');
  assert.equal(await readFile(join(publicDirectory, 'source-only.txt'), 'utf8'), 'Keep source files unchanged.');
});

test('missing build entry fails clearly before generating any output', async (t) => {
  const { dist } = await fixture(t);
  await assert.rejects(finalizeBuild(dist), /index\.html is missing.*Run the Vite build first/);
  assert.deepEqual(await readdir(dist), []);
});

test('repeated finalization updates entry points without removing an existing domain or unrelated output', async (t) => {
  const { dist } = await fixture(t);
  await writeFile(join(dist, 'index.html'), appHtml);
  await writeFile(join(dist, 'CNAME'), 'camick.org\n');
  await writeFile(join(dist, 'keep-me.txt'), 'This artifact belongs to another build step.');
  await finalizeBuild(dist);
  const updatedHtml = appHtml.replace('app-b2.js', 'app-c3.js');
  await writeFile(join(dist, 'index.html'), updatedHtml);
  const result = await finalizeBuild(dist);

  assert.equal(result.cnameCopied, false);
  assert.equal(await readFile(join(dist, 'CNAME'), 'utf8'), 'camick.org\n');
  assert.equal(await readFile(join(dist, 'keep-me.txt'), 'utf8'), 'This artifact belongs to another build step.');
  assert.equal(await readFile(join(dist, 'sports', 'index.html'), 'utf8'), updatedHtml);
  assert.equal(await readFile(join(dist, '404.html'), 'utf8'), updatedHtml);
});

test('CLI supports a positional build directory, defaults to dist, and reports missing builds without dependencies', async (t) => {
  const { directory, dist } = await fixture(t);
  await writeFile(join(dist, 'index.html'), appHtml);

  const explicit = spawnSync(process.execPath, [scriptPath, dist], { cwd: tmpdir(), encoding: 'utf8' });
  assert.equal(explicit.status, 0, explicit.stderr);
  assert.match(explicit.stdout, /Prepared 10 route entry points/);

  const defaultPath = spawnSync(process.execPath, [scriptPath], { cwd: directory, encoding: 'utf8' });
  assert.equal(defaultPath.status, 0, defaultPath.stderr);

  const missing = spawnSync(process.execPath, [scriptPath, join(directory, 'missing')], { cwd: dirname(directory), encoding: 'utf8' });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Run the Vite build first/);
});
