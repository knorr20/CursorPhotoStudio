import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { build } from 'esbuild';

// Test the actual TypeScript helpers without a browser, bookings API or payment account.
const { outputFiles } = await build({
  stdin: {
    contents: [
      'export * from "./src/utils/availability";',
      'export * from "./src/utils/bookingCalculations";',
      'export * from "./src/utils/studioHours";',
    ].join('\n'),
    resolveDir: process.cwd(),
  },
  platform: 'node', bundle: true, write: false, format: 'esm',
});
const { available, calculatePrice, studioTime, moveMonth, TIME_SLOTS } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
assert.equal(TIME_SLOTS.length, 15);
const now = { date: '2026-12-23', minutes: 1020 };
assert.deepEqual(studioTime(new Date('2026-12-24T01:00Z')), now);
assert.deepEqual(studioTime(new Date('2026-07-01T07:00Z')), { date: '2026-07-01', minutes: 0 });
for (const day of [29, 30, 31]) {
  const next = moveMonth(new Date(2027, 0, day), 1);
  assert.equal(next.getMonth(), 1);
  assert.equal(next.getDate(), 1);
}
let count = 0;
for (let d = 0; d < 7; d++) {
  const date = '2027-01-' + String(4 + d).padStart(2, '0');
  for (let i = 0; i < TIME_SLOTS.length; i++) {
    for (let j = i + 1; j < TIME_SLOTS.length; j++) {
      const hours = j - i;
      const rate = (d < 5 ? 50 : 60) - (hours >= 5 ? 10 : 0);
      const args = [date, TIME_SLOTS[i], TIME_SLOTS[j]];
      assert.equal(calculatePrice(...args).total, hours < 2 ? 0 : hours * rate);
      assert.equal(available([], ...args, now), hours >= 2);
      count++;
    }
  }
}
assert.equal(count, 735);
const date = '2026-12-28';
const busy = { date, startTime: '12:00 PM', endTime: '2:00 PM', status: 'confirmed' };
for (const [start, end, value] of [['8:00 AM','12:00 PM',true], ['9:00 AM','1:00 PM',false],
  ['11:00 AM','4:00 PM',false], ['2:00 PM','4:00 PM',true], ['8:00 PM','10:00 PM',true],
  ['8:00 PM','11:00 PM',false]]) {
  assert.equal(available([busy],date,start,end,now),value);
}
assert.ok(available([{...busy,status:'cancelled'}],date,'12:00 PM','2:00 PM',now));
assert.ok(!available([],now.date,'5:00 PM','8:00 PM',now));
console.log('PASS: 735 weekday/weekend time pairs. Boundaries, cancelled and overlapping rentals, winter/summer LA time and February.');
const root = 'https://www.23photostudio.com';
const read = name => readFile('dist/' + name, 'utf8');
const sitemap = await read('sitemap.xml');
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
const paths = ['/', '/studio', '/privacy', '/terms'];
assert.deepEqual(urls.sort(), paths.map(path => root+path).sort());
assert.ok((await read('robots.txt')).includes('Sitemap: ' + root + '/sitemap.xml'));
const titles = new Set(), descriptions = new Set();
for (const path of paths) {
  const html = await read((path === '/' ? 'index' : path.slice(1)) + '.html');
  for (const key of ['<h1', '<title', 'name="description"', 'rel="canonical"', 'name="robots"',
       'property="og:url"','type="application/ld+json"']) {
    assert.equal(html.split(key).length - 1, 1, path + ' ' + key);
  }
  titles.add(html.match(/<title[^>]*>(.*?)<\/title>/)[1]);
  descriptions.add(html.match(/name="description" content="([^"]+)"/)[1]);
  assert.ok(html.includes('rel="canonical" href="' + root + path + '"'));
  assert.ok(html.includes('property="og:url" content="' + root + path + '"'));
  assert.ok(!html.includes('noindex'));
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
  assert.ok(ld.some(item => item.url === root+path && item['@id'] === root+path+'#page'));
  if (path === '/' || path === '/studio') {
    const business = ld.find(item => item['@type'] === 'LocalBusiness');
    assert.equal(business.address.postalCode, '91601');
    assert.equal(business.openingHoursSpecification.closes, '22:00');
    assert.ok((await stat('dist'+new URL(business.image).pathname)).size > 0);
  }
  if (path !== '/') assert.ok(ld.some(item => item['@type'] === 'BreadcrumbList'));
}
assert.equal(titles.size, 4);
assert.equal(descriptions.size, 4);
for (const privatePath of ['404.html','admin.html']) {
  const html = await read(privatePath);
  assert.ok(html.includes('noindex') && !html.includes('rel="canonical"'));
}
console.log('PASS: 4 public HTML pages, unique titles and descriptions, H1, canonical, JSON-LD, Open Graph, robots, sitemap, noindex on admin and 404.');
