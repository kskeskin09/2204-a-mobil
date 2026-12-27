// Uses invented messages and a fake network. It never calls Supabase or Cloudflare.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { isDanger as isDangerInApp } from '../../../danger.ts';
import { reportTypes } from '../../../reportTypes.ts';
import { videoPool } from '../../../videos.ts';

const env = {
  SUPABASE_URL: 'https://db.test',
  SUPABASE_SECRET_KEYS: '{"default":"server-key"}',
  CLOUDFLARE_ACCOUNT_ID: 'account',
  CLOUDFLARE_AI_TOKEN: 'ai-token',
};
let handler;
globalThis.Deno = { env: { get: (name) => env[name] }, serve: (value) => (handler = value) };
const { types, videos, videoTypes, advice, isDanger, parseRating } = await import('./index.ts');
console.error = () => {};

const id = '00000000-0000-4000-8000-000000000001';
async function send({ user = 'student', report = {}, answers = [] }) {
  const calls = { ai: [], saved: [] };
  const row = {
    id, message: 'Sınavdan korkuyorum', student_id: 'student', counselor_id: 'counselor',
    category: null, risk_level: null, ...report,
  };
  globalThis.fetch = async (url, options) => {
    if (url.includes('/auth/')) return user ? Response.json({ id: user }) : new Response('', { status: 401 });
    if (url.includes('/rpc/')) {
      calls.saved.push(JSON.parse(options.body));
      return new Response(null, { status: 204 });
    }
    if (url.includes('/rest/')) return Response.json([row]);
    calls.ai.push(options.body);
    const answer = answers.shift();
    if (!answer) return new Response('', { status: 429 });
    return Response.json({ result: { choices: [{ message: { content: answer } }] } });
  };
  const response = await handler(
    new Request('https://fn.test', { method: 'POST', headers: { Authorization: 'Bearer x' }, body: JSON.stringify({ id }) }),
  );
  return { status: response.status, body: await response.json(), ...calls };
}
const reply = (type, urgency, ...videos) => JSON.stringify({ type, urgency, videos });

test('app, function and database share the same types and videos', () => {
  assert.deepEqual(
    Object.fromEntries(Object.entries(types).map(([key, [route]]) => [key, route])),
    Object.fromEntries(Object.entries(reportTypes).map(([key, { route }]) => [key, route])),
  );
  assert.deepEqual(Object.keys(videos).sort(), videoPool.map((v) => v.id).sort());
  assert.deepEqual(Object.keys(videoTypes).sort(), Object.keys(videos).sort());
  for (const type of Object.values(videoTypes).flat()) assert.ok(type in types, type);
  const file = readdirSync('supabase/migrations').filter((name) => name.includes('report_ratings')).at(-1);
  const check = readFileSync('supabase/migrations/' + file, 'utf8').match(/check \(category in \(([^)]*)\)/)[1];
  assert.deepEqual(check.match(/\w+/g).sort(), Object.keys(types).sort());
});

test('every type keeps its videos, and only what Tosbi does changes', () => {
  const action = (type, urgency) => advice({ type, urgency, videos: ['stress'] });
  assert.deepEqual(action('academic_anxiety', 4), { action: 'video', videos: ['stress'] });
  assert.deepEqual(action('academic_anxiety', 5), { action: 'urgent', videos: ['stress'] });
  assert.deepEqual(action('physical_bullying', 2), { action: 'counselor', videos: ['stress'] });
  assert.deepEqual(action('abuse', 4), { action: 'urgent', videos: ['stress'] });
});

test('only valid AI answers are accepted', () => {
  const read = (response) => parseRating({ response });
  assert.deepEqual(read('Yanıt:\n```json\n' + reply('fear', 2) + '\n```'), { type: 'fear', urgency: 2, videos: [] });
  assert.deepEqual(read({ type: 'academic_anxiety', urgency: 2, videos: ['stress', 'uydurma', 'stress'] }).videos, ['stress']);
  for (const type of ['psychological_bullying', 'grief', 'substance', 'abuse']) assert.deepEqual(read(reply(type, 3, 'stress')).videos, []);
  assert.deepEqual(read(reply('academic_anxiety', 1, 'stress')).videos, []);
  for (const bad of ['', 'merhaba', '{bozuk}', reply('fear', 6), reply('fear', 2.5), reply('uydurma', 2), reply('toString', 2)])
    assert.equal(read(bad), null);
});

test('clear danger is recognised without the AI, in the app and on the server', () => {
  const urgent = ['İNTİHAR etmeyi düşünüyorum', 'artık  yaşamak istemiyorum', 'Kendime zarar verdim', 'kendimi öldüreceğim',
    'Artık yaşamak istemiyorum, her şeyi bitirmeyi düşünüyorum.', 'ARTIK YAŞAMAK İSTEMİYORUM', 'artik yasamak istemiyorum',
    'olmek istiyorum', 'canıma kıyacağım', 'KENDIMI KESIYORUM'];
  for (const check of [isDanger, isDangerInApp]) {
    for (const text of urgent) assert.ok(check(text), text);
    for (const text of ['Sınav beni çok yordu', 'Kendimi kötü hissediyorum', 'Yarışmada birinci olmak istiyorum'])
      assert.ok(!check(text), text);
  }
  const rule = (file) => readFileSync(file, 'utf8').match(/const danger =[\s\S]*?\n}\n/)[0];
  assert.equal(rule('danger.ts'), rule('supabase/functions/rate-report/index.ts'));
});

test('a report is rated, saved and answered without the identity leaving', async () => {
  const result = await send({ answers: [reply('academic_anxiety', 3, 'stress')] });
  assert.deepEqual(result.body, { action: 'video', videos: ['stress'] });
  assert.deepEqual(result.saved, [{ p_id: id, p_category: 'academic_anxiety', p_risk: 3 }]);
  assert.ok(result.ai[0].includes('Sınavdan korkuyorum'));
  for (const secret of ['student', 'counselor_id', id]) assert.ok(!result.ai[0].includes('"' + secret));
});

test('the second model is used when the first gives no usable answer', async () => {
  const result = await send({ answers: ['anlamadım', reply('fight', 3)] });
  assert.equal(result.ai.length, 2);
  assert.equal(result.saved[0].p_category, 'fight');
});

test('without the AI the report stays unrated, except for clear danger', async () => {
  const plain = await send({});
  assert.deepEqual(plain.body, { action: 'unrated', videos: [] });
  assert.deepEqual(plain.saved, []);
  const danger = await send({ report: { message: 'Yaşamak istemiyorum' } });
  assert.equal(danger.body.action, 'urgent');
  assert.deepEqual(danger.saved, [{ p_id: id, p_category: 'self_harm', p_risk: 5 }]);
  const missed = await send({ report: { message: 'Yaşamak istemiyorum' }, answers: [reply('motivation', 2, 'grit')] });
  assert.deepEqual(missed.body, { action: 'urgent', videos: [] });
});

test('access and repeated calls', async () => {
  assert.equal((await send({ user: null })).status, 401);
  const stranger = await send({ user: 'stranger' });
  assert.equal(stranger.status, 404);
  assert.equal(stranger.ai.length, 0);
  assert.equal((await send({ report: { student_id: null }, answers: [reply('fear', 2)] })).status, 200);
  const repeated = await send({ report: { category: 'fight', risk_level: 2 } });
  assert.equal(repeated.ai.length + repeated.saved.length, 0);
  assert.deepEqual((await send({ user: 'counselor', answers: [reply('fear', 2)] })).body, { rated: true });
});
