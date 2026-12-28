import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PRACTICE } from '../shared/languages.js';
import { CULTURES, onYouTube } from '../web/src/lib/cultures.js';

const web = (path) => new URL(`../web/${path}`, import.meta.url);
const photos = JSON.parse(readFileSync(web('src/lib/culture-photos.json')));

test('every culture has a language with its own voice, and photos that credit their author', () => {
  assert.deepEqual(Object.keys(CULTURES).sort(), PRACTICE.filter((code) => code !== 'en-IN').sort());
  for (const code of Object.keys(CULTURES)) {
    assert.equal(photos[code].length, 3);
    for (const { src, alt, by, licence, page } of photos[code]) {
      assert.ok(existsSync(web(`public${src}`)), src);
      assert.ok(alt && by && licence && page.startsWith('https://commons.wikimedia.org/'), src);
    }
  }
});

test('songs and films open as a search', () => {
  assert.equal(onYouTube('Naatu Naatu', 'RRR'), 'https://www.youtube.com/results?search_query=Naatu%20Naatu%20RRR');
});
