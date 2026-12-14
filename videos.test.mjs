import assert from 'node:assert/strict';
import test from 'node:test';
import { filterVideos, videoPool } from './videos.ts';

test('Tüm sınıflarda her video bir kez listelenir', () => {
  const results = filterVideos('  ', null);
  assert.equal(results.length, videoPool.length);
  assert.equal(new Set(results.map(video => video.id)).size, results.length);
});

test('Türkçe ve sade yazım aynı konuyu bulur', () => {
  for (const query of ['İLETİŞİM', 'iletisim', 'ILETISIM']) {
    assert.deepEqual(filterVideos(query, null).map(video => video.id), ['speaking']);
  }
});

test('Başlık, konuşmacı ve sınıf birlikte süzülür', () => {
  assert.equal(filterVideos('  ANGELA   hedefe ', 9)[0]?.id, 'grit');
  assert.deepEqual(filterVideos('angela hedefe', 10), []);
  assert.deepEqual(filterVideos('eşleşmeyen', null), []);
});
