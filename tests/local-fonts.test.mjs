import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('Supplied fonts are self-hosted with all subset URLs present and licensed', () => {
  const css = fs.readFileSync('src/app/fonts.css', 'utf8');
  const urls = [...css.matchAll(/url\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]);
  assert.equal(new Set(urls).size, 39);
  for (const url of urls) {
    assert.ok(url.startsWith('/fonts/'));
    assert.equal(fs.readFileSync(`public${url}`).subarray(0, 4).toString(), 'wOF2');
  }
  for (const family of ['IBM_Plex_Mono', 'IBM_Plex_Sans_Arabic', 'Inter', 'Lalezar']) {
    assert.match(
      fs.readFileSync(`public/fonts/${family}/OFL.txt`, 'utf8'),
      /SIL OPEN FONT LICENSE/i,
    );
  }
  assert.equal(
    (css.match(/@font-face/g) || []).length,
    (css.match(/unicode-range:/g) || []).length,
  );
  for (const family of ['Lalezar', 'IBM Plex Sans Arabic', 'Inter', 'IBM Plex Mono']) {
    assert.ok(css.includes(`'${family}'`));
  }
});

test('Root layout uses supplied CSS instead of Google font generation', () => {
  const layout = fs.readFileSync('src/app/layout.tsx', 'utf8');
  assert.match(layout, /import '\.\/fonts\.css'/);
  assert.doesNotMatch(layout, /next\/font\/google|\.variable|IBM_Plex_Sans_Arabic\(/);
  const css = fs.readFileSync('src/app/fonts.css', 'utf8');
  for (const token of ['display', 'body', 'latin', 'mono'])
    assert.ok(css.includes(`--f-${token}:`));
});
