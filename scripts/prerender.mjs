import { build } from 'vite';
import { readFile, writeFile, copyFile, rm } from 'node:fs/promises';

// The original room photo has a .png filename but contains JPEG data.
await copyFile('dist/studio/interior-1.png', 'dist/studio/space.jpg');
const template = await readFile('dist/index.html', 'utf8');
const sitemap = await readFile('dist/sitemap.xml', 'utf8');
const urls = Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g), m => new URL(m[1]));
if (urls.length !== 4 || !template.includes('<!--route-head-->')) throw Error('Check sitemap or HTML template');
try {
  await build({
    ssr: { noExternal: ['react-helmet-async'] },
    build: { ssr: 'src/prerender.tsx', outDir: 'dist-ssr', copyPublicDir: false },
  });
  const { render } = await import('../dist-ssr/prerender.js');
  for (const url of urls) {
    const path = url.pathname;
    const { head, html } = await render(path);
    if (!head.includes('href="' + url.href + '"') || (head.match(/rel="canonical"/g) || []).length !== 1
      || (head.match(/name="description"/g) || []).length !== 1 || !html.includes('<h1')) {
      throw Error('Missing or conflicting metadata for ' + path);
    }
    const page = template.replace('<!--route-head-->', () => head).replace('<div id="root"></div>',
      () => '<div id="root" data-route="' + path + '">' + html + '</div>');
    await writeFile('dist' + (path === '/' ? '/index' : path) + '.html', page);
  }
  // Vercel clean URLs serve these without a catch-all homepage rewrite.
  for (const name of ['admin', '404']) {
    const hidden = '<meta data-rh="true" name="robots" content="noindex, nofollow" />';
    await writeFile('dist/' + name + '.html', template.replace('<!--route-head-->', hidden));
  }
} finally {
  await rm('dist-ssr', { recursive: true, force: true });
}
