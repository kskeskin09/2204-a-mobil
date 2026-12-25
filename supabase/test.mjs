import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite();
const [s, t, c, d] = [1, 2, 3, 4].map((n) => '00000000-0000-4000-8000-00000000000' + n);
await db.exec(`
 create role anon; create role authenticated; create role service_role; create schema auth;
 create table auth.users(id uuid primary key,email text);
 create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
`);
const files = readdirSync('supabase/migrations')
  .filter((f) => f.endsWith('.sql'))
  .sort();
const meetings = files.findIndex((f) => f.includes('meetings_moods_students'));
const apply = async (list) => {
  for (const f of list) await db.exec(readFileSync('supabase/migrations/' + f, 'utf8'));
};
await apply(files.slice(0, meetings));
await db.exec(`
 insert into auth.users values ('${s}','s'),('${t}','t'),('${c}','c'),('${d}','d');
 insert into account_profiles values ('${s}','student'),('${t}','student'),('${c}','counselor'),('${d}','counselor');
 insert into private.counselor_assignments values ('${s}','${c}'),('${t}','${c}');
 -- Records from the previous app version.
 insert into private.appointments(student_id,counselor_id,school_day,lesson,status) values
  ('${t}','${c}','2099-01-01',1,'pending'),('${t}','${c}','2099-01-02',2,'approved'),
  ('${s}','${c}','2020-01-01',1,'approved'),('${s}','${c}','2099-01-01',1,'cancelled');
 insert into private.weekly_journal(student_id,monday,mood,note) values ('${s}','2020-01-06',1,'old secret');
`);
await apply(files.slice(meetings));
await db.exec('set role authenticated;');
async function run(user, sql) {
  await db.exec("set test.uid='" + user + "'");
  return (await db.query('select ' + sql + ' as value')).rows[0].value;
}
const overview = 'meeting_overview()';
const items = async (user) => (await run(user, overview)).items;

// Open requests from the previous version become one open request.
assert.equal((await items(s)).length, 0);
assert.equal((await items(t)).length, 1);
const carried = (await items(c))[0];
assert.equal(carried.student, 't');
assert.equal(carried.met_at, null);

await run(s, 'request_meeting()');
await run(s, 'request_meeting()');
assert.equal((await items(s)).length, 1);
assert.equal((await items(s))[0].student, null);
assert.equal((await run(s, overview)).assigned, true);
assert.equal((await items(c)).length, 2);
assert.equal((await items(d)).length, 0);
await assert.rejects(run(c, 'request_meeting()'), { code: '42501' });
const complete = `complete_meeting('${(await items(s))[0].id}')`;
await assert.rejects(run(d, complete), { code: 'P0002' });
await assert.rejects(run(s, complete), { code: '42501' });
await run(c, complete);
const metAt = (await items(s))[0].met_at;
assert.ok(metAt);
await run(c, complete);
assert.equal((await items(s))[0].met_at, metAt);
await run(s, 'request_meeting()');
assert.equal((await items(s)).length, 2);

const mood = (n, value, note = '') =>
  `record_mood('00000000-0000-4000-9000-00000000000${n}',${value},'${note}')`;
await assert.rejects(run(s, mood(1, 5.5)), { code: '23514' });
await run(s, mood(1, 2.25, 'private note'));
await run(s, mood(1, 2.25, 'private note'));
await assert.rejects(run(s, mood(2, 4)), { code: 'P0001' });
const log = await run(s, 'mood_log()');
assert.deepEqual(log.entries.map((e) => [e.mood, e.weekly]), [[2.25, false], [1, true]]);
assert.ok(log.wait > 3500 && log.wait <= 3600);
await run(t, mood(3, 3));
await db.exec(`reset role; update private.mood_entries set created_at = created_at - interval '61 minutes'
 where student_id = '${s}' and not weekly; set role authenticated;`);
assert.equal((await run(s, 'mood_log()')).wait, 0);
await run(s, mood(2, 4));
for (const call of ['mood_log()', mood(4, 3)]) await assert.rejects(run(c, call), { code: '42501' });

const detail = `student_detail('${s}')`;
const beforeAnonymous = await run(c, detail);
await run(s, "submit_report('hidden text',true,gen_random_uuid())");
assert.deepEqual(await run(c, detail), beforeAnonymous);
await run(s, "submit_report('named text',false,gen_random_uuid())");
await run(t, "submit_report('other student',false,gen_random_uuid())");
const full = await run(c, detail);
assert.deepEqual(full.reports.map((r) => r.message), ['named text']);
assert.deepEqual(full.moods.map((m) => m.mood), [4, 2.25]);
assert.equal(full.meetings.length, 2);
for (const secret of ['hidden text', 'private note', 'old secret', 'other student'])
  assert.ok(!JSON.stringify(full).includes(secret));
for (const user of [s, t, d]) await assert.rejects(run(user, detail), { code: '42501' });
const remove = `delete_mood('${log.entries[0].id}')`;
await run(t, remove);
assert.equal((await run(c, detail)).moods.length, 2);
await run(s, remove);
assert.deepEqual((await run(c, detail)).moods.map((m) => m.mood), [4]);

const assign = `set_video_assignment('${s}','stress',true)`;
await assert.rejects(run(d, assign), { code: '42501' });
await run(c, assign);
assert.deepEqual((await run(s, 'assigned_videos()'))[0].videos, ['stress']);
assert.deepEqual((await run(t, 'assigned_videos()'))[0].videos, []);
await run(c, assign.replace('true', 'false'));
assert.deepEqual((await run(s, 'assigned_videos()'))[0].videos, []);

// Ratings: the AI fills empty ones only, the counselor can change them, students and other counselors cannot.
const reportRows = async (user) => {
  await db.exec("set test.uid='" + user + "'");
  return (await db.query(`select id, message, category, risk_level, ai_rated, priority from reports
    order by priority desc, created_at desc, id desc`)).rows;
};
const inbox = await reportRows(c);
const reportId = (message) => inbox.find((r) => r.message === message).id;
const [hiddenId, namedId, otherId] = ['hidden text', 'named text', 'other student'].map(reportId);
const aiRating = async (id, type, risk) => {
  await db.exec('reset role; set role service_role');
  await db.query(`select save_ai_rating('${id}','${type}',${risk})`);
  await db.exec('reset role; set role authenticated');
};
await assert.rejects(run(c, `save_ai_rating('${namedId}','fight',2)`), { code: '42501' });
await aiRating(namedId, 'academic_anxiety', 3);
await aiRating(hiddenId, 'self_harm', 1);
await aiRating(hiddenId, 'other', 1);
assert.deepEqual(
  (await reportRows(c)).map((r) => [r.message, r.category, r.risk_level, r.ai_rated]),
  [['hidden text', 'self_harm', 5, true], ['other student', null, null, false], ['named text', 'academic_anxiety', 3, true]],
);
const rate = `rate_report('${namedId}','fight',5)`;
for (const user of [s, d]) await assert.rejects(run(user, rate), { code: '42501' });
await assert.rejects(run(c, rate.replace('fight', 'unknown')), { code: '23514' });
await assert.rejects(run(c, rate.replace(',5)', ',6)')), { code: '23514' });
await run(c, rate);
await aiRating(namedId, 'other', 1);
const handled = `set_report_handled('${hiddenId}',true)`;
for (const user of [s, d]) await assert.rejects(run(user, handled), { code: '42501' });
await run(c, handled);
assert.deepEqual((await reportRows(c)).map((r) => [r.id, r.priority]), [[namedId, 50], [otherId, 45], [hiddenId, 0]]);
await run(c, handled.replace('true', 'false'));
assert.equal((await reportRows(c)).find((r) => r.id === hiddenId).priority, 50);
assert.equal((await reportRows(s)).length, 0);

// Names, classes and school numbers.
const lists = async (user) => run(user, 'assigned_videos()');
assert.equal((await lists(c)).find((r) => r.id === s).label, 's');
assert.equal((await lists(c)).find((r) => r.id === s).info, null);
assert.equal(await run(s, 'my_details()'), null);
await db.exec(`reset role; insert into private.student_details values
 ('${s}','Deneme Öğrenci','9','A','101'),('${t}','Örnek Kişi','Hazırlık','B','102'); set role authenticated;`);
const info = { class: '9', section: 'A', number: '101' };
assert.deepEqual(await run(s, 'my_details()'), { name: 'Deneme Öğrenci', ...info });
assert.equal((await run(t, 'my_details()')).number, '102');
await assert.rejects(run(c, 'my_details()'), { code: '42501' });
const listed = (await lists(c)).find((r) => r.id === s);
assert.deepEqual([listed.label, listed.info], ['Deneme Öğrenci', info]);
const own = await lists(s);
assert.deepEqual([own.length, own[0].label, own[0].info], [1, null, null]);
assert.deepEqual(await lists(d), []);
const requested = (await items(c)).find((m) => m.student === 'Deneme Öğrenci');
assert.deepEqual(requested.info, info);
assert.ok((await items(s)).every((m) => m.student === null && m.info === null));
// A report without a name carries nothing that leads to the student.
const { rows: [anonymous] } = await db.query(`select * from public.reports where id = '${hiddenId}'`);
assert.equal(anonymous, undefined);
await db.exec("set test.uid='" + c + "'");
const { rows: [seen] } = await db.query(`select * from public.reports where id = '${hiddenId}'`);
assert.equal(seen.student_id, null);
for (const secret of [s, 'Deneme Öğrenci', '101']) assert.ok(!Object.values(seen).includes(secret));
await db.exec('reset role');
for (const values of [`'${c}','X','9','A','101'`, `'${c}',' ','9','A','103'`, `'${c}','X','9','A','10a'`, `'${c}','X','9','A','0103'`])
  await assert.rejects(db.exec(`insert into private.student_details values (${values})`));
await db.exec('set role authenticated');

// The account script. Only the secret key may call these.
const e = '00000000-0000-4000-8000-000000000005';
const save = (id, counselor, number) => `save_student('${id}','${counselor}','Yeni Kişi','9','C','${number}')`;
for (const call of ["account_by_email('t')", save(e, c, '103')])
  await assert.rejects(run(c, call), { code: '42501' });
await db.exec(`reset role; insert into auth.users values ('${e}','103@x'); set role service_role`);
assert.deepEqual(await run(c, "account_by_email('103@X')"), { id: e, role: null, ready: false });
assert.equal(await run(c, "account_by_email('none')"), null);
await assert.rejects(run(c, save(e, t, '103')), { code: 'P0002' });
await assert.rejects(run(c, save(d, c, '103')), { code: '42501' });
await assert.rejects(run(c, save(e, c, '102')), { code: '23505' });
await run(c, save(e, c, '103'));
await run(c, save(e, d, '104'));
assert.deepEqual(await run(c, "account_by_email('103@x')"), { id: e, role: 'student', ready: true });
await db.exec('set role authenticated');
assert.equal((await run(e, 'my_details()')).number, '104');
assert.deepEqual((await lists(d)).map((r) => r.label), ['Yeni Kişi']);

// After a counselor change the former counselor loses access and the open request can be moved.
await db.exec(`reset role; update private.counselor_assignments set counselor_id = '${d}' where student_id = '${s}';
 set role authenticated;`);
await assert.rejects(run(c, detail), { code: '42501' });
assert.equal((await items(c)).filter((m) => !m.met_at).length, 1);
assert.equal((await items(s)).filter((m) => !m.met_at).length, 0);
await run(s, 'request_meeting()');
assert.equal((await items(d)).length, 1);
assert.ok(!JSON.stringify([await items(c), await lists(c)]).includes('Deneme Öğrenci'));
assert.equal((await items(d))[0].student, 'Deneme Öğrenci');
assert.deepEqual((await run(d, detail)).reports, []);

// Deleting a student removes everything that carries the student's id and keeps the rest.
// The request only marks the account and can be withdrawn.
await db.exec('reset role');
await apply([files.find((f) => f.includes('delete_student'))]);
await db.exec('set role authenticated');
const requests = 'open_deletion_requests()';
assert.equal(await run(s, 'deletion_request()'), false);
for (const wanted of [true, true, false, true]) assert.equal(await run(s, `deletion_request(${wanted})`), wanted);
assert.equal(await run(s, 'deletion_request()'), true);
assert.equal(await run(t, 'deletion_request()'), false);
await assert.rejects(run(c, 'deletion_request(true)'), { code: '42501' });
await assert.rejects(run(c, requests), { code: '42501' });
assert.ok((await items(s)).length > 0);
await db.exec('set role service_role');
assert.deepEqual((await run(c, requests)).map((r) => [r.name, r.info.number]), [['Deneme Öğrenci', '101']]);
await db.exec('set role authenticated');
const erase = (id) => `delete_student_records('${id}')`;
for (const call of [erase(s), `student_summary('${s}')`]) await assert.rejects(run(c, call), { code: '42501' });
await db.exec('reset role');
const holders = (await db.query(`select n.nspname || '.' || r.relname as name, a.attname as col
 from pg_constraint k join pg_class r on r.oid = k.conrelid join pg_namespace n on n.oid = r.relnamespace
 join pg_attribute a on a.attrelid = r.oid and a.attnum = k.conkey[1]
 where k.contype = 'f' and k.confrelid = 'auth.users'::regclass`)).rows;
const countFor = async (id) => {
  let total = 0;
  for (const h of holders)
    total += (await db.query(`select count(*)::int as n from ${h.name} where ${h.col} = '${id}'`)).rows[0].n;
  return total;
};
assert.ok(holders.length >= 9 && (await countFor(s)) > 5);
const othersBefore = await countFor(t);
await db.exec('set role service_role');
await assert.rejects(run(c, erase(c)), { code: '42501' });
const summary = await run(c, `student_summary('${s}')`);
assert.deepEqual([summary.name, summary.info, summary.reports, summary.moods], ['Deneme Öğrenci', info, 1, 2]);
assert.ok(summary.meetings >= 1);
await run(c, erase(s));
await run(c, erase(s));
await db.exec(`reset role; delete from auth.users where id = '${s}'`);
assert.equal(await countFor(s), 0);
assert.equal(await countFor(t), othersBefore);
assert.equal((await db.query(`select 1 from public.reports where id = '${hiddenId}'`)).rows.length, 1);
await db.exec('set role authenticated');

for (const table of ['private.meeting_requests', 'private.mood_entries', 'private.student_details', 'private.deletion_requests'])
  await assert.rejects(db.query('select * from ' + table), { code: '42501' });
await db.exec('set role anon');
for (const call of [overview, 'request_meeting()', complete, 'mood_log()', mood(5, 3), remove, detail, rate, handled, 'my_details()', 'deletion_request()'])
  await assert.rejects(db.query('select public.' + call), { code: '42501' });
await db.close();
console.log('Meeting, mood, student detail, report rating and video access tests passed');
