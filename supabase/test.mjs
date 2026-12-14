import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new PGlite();
const [s, t, c, d] = [1, 2, 3, 4].map((n) => '00000000-0000-4000-8000-00000000000' + n);
await db.exec(`
 create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key,email text);
 create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
`);
for (const f of readdirSync('supabase/migrations')
  .filter((f) => f.endsWith('.sql'))
  .sort())
  await db.exec(readFileSync('supabase/migrations/' + f, 'utf8'));
await db.exec(`
 insert into auth.users values ('${s}','s'),('${t}','t'),('${c}','c'),('${d}','d');
 insert into account_profiles values ('${s}','student'),('${t}','student'),('${c}','counselor'),('${d}','counselor');
 insert into private.counselor_assignments values ('${s}','${c}'),('${t}','${c}');
 set role authenticated;
`);
async function run(user, sql) {
  await db.exec("set test.uid='" + user + "'");
  return (await db.query('select ' + sql + ' as value')).rows[0].value;
}
const overview = 'appointment_overview(1)';
const day = (await run(s, overview)).days[0].day;
const ask = `request_appointment('${day}',10)`;
await assert.rejects(run(s, `request_appointment(date '${day}'+5,1)`), { code: '22023' });
await assert.rejects(run(s, `request_appointment('${day}',11)`), { code: '22023' });
await run(s, ask);
await assert.rejects(run(s, ask), { code: '23505' });
await run(t, `request_appointment('${day}',1)`);
const id = (await run(s, overview)).items[0].id;
const action = (a) => `appointment_action('${id}','${a}')`;
await assert.rejects(run(d, action('approve')), { code: 'P0002' });
await assert.rejects(run(s, action('approve')), { code: '42501' });
assert.equal((await run(c, overview)).items.length, 2);
assert.equal((await run(d, overview)).items.length, 0);
assert.equal((await run(s, overview)).items[0].student, null);
assert.equal((await run(c, overview)).items.find((v) => v.id === id).student, 's');
await run(c, action('approve'));
await assert.rejects(run(c, action('approve')), { code: 'P0002' });
assert.equal((await run(t, overview)).days[0].full, true);
assert.equal((await run(t, overview)).items[0].status, 'declined');
await assert.rejects(run(t, ask), { code: 'P0001' });
await assert.rejects(run(d, action('cancel')), { code: 'P0002' });
await run(c, action('cancel'));
assert.equal((await run(t, overview)).days[0].full, false);
assert.equal((await run(s, overview)).items[0].status, 'cancelled');
assert.equal((await run(s, overview)).items[0].unread, true);
await run(s, action('read'));
assert.equal((await run(s, overview)).items[0].unread, false);
await run(t, ask);
await run(s, "weekly_diary('save',4,'test')");
const diary = await run(s, "weekly_diary('save',2,'updated')");
assert.equal(diary.entries.length, 1);
assert.equal(diary.entries[0].note, 'updated');
assert.equal((await run(t, 'weekly_diary()')).entries.length, 0);
await assert.rejects(run(c, 'weekly_diary()'), { code: '42501' });
assert.equal((await run(s, "weekly_diary('delete')")).entries.length, 0);
const assign = `set_video_assignment('${s}','stress',true)`;
await assert.rejects(run(d, assign), { code: '42501' });
await run(c, assign);
assert.deepEqual((await run(s, 'assigned_videos()'))[0].videos, ['stress']);
assert.deepEqual((await run(t, 'assigned_videos()'))[0].videos, []);
await run(c, assign.replace('true', 'false'));
assert.deepEqual((await run(s, 'assigned_videos()'))[0].videos, []);
await db.close();
console.log('Appointment, diary and video access tests passed');
