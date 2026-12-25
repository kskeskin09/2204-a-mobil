import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import {
  addStudents, createApi, deleteStudent, listRequests, readList, resetPassword, studentDomain, temporaryPassword,
} from './ogrenciler.mjs';
import * as app from '../studentInfo.ts';

const list = 'Ad Soyad;Sınıf;Şube;Okul No\r\nÇiğdem Örnek;9;A;0101\r\n"Işık Deneme";10;B;102\r\n;;;\r\n';
const latin = Buffer.from(list.replace(/[ıİşŞğĞ]/g, (c) => String.fromCharCode({ ı: 253, İ: 221, ş: 254, Ş: 222, ğ: 240, Ğ: 208 }[c])), 'latin1');

test('reads Excel lists in both encodings', () => {
  const expected = [
    { name: 'Çiğdem Örnek', class: '9', section: 'A', number: '101' },
    { name: 'Işık Deneme', class: '10', section: 'B', number: '102' },
  ];
  assert.deepEqual(readList(Buffer.from(list)), expected);
  assert.deepEqual(readList(Buffer.from('\ufeff' + list)), expected);
  assert.deepEqual(readList(latin), expected);
  assert.deepEqual(readList(Buffer.from(list.replaceAll(';', ','))), expected);
});

test('reports every bad row without names', () => {
  const bad = 'ad soyad;sınıf;şube;okul no\nGizli Kişi;9;A;1\nGizli Kişi;9;A;01\nGizli Kişi;;A;x\nGizli;9\n';
  assert.throws(() => readList(Buffer.from(bad)), (error) => {
    assert.match(error.message, /3\. satır.*2\. satır/);
    assert.match(error.message, /4\. satırda sınıf/);
    assert.match(error.message, /4\. satırda okul numarası/);
    assert.match(error.message, /5\. satırda sütun/);
    return !error.message.includes('Gizli');
  });
  assert.throws(() => readList(Buffer.from('a;b\n1;2')), /başlıklar/);
  assert.throws(() => readList(Buffer.from('ad soyad;sınıf;şube;okul no\n')), /öğrenci yok/);
});

test('the app signs in with the address the script creates', () => {
  assert.equal(app.studentDomain, studentDomain);
  assert.equal(app.loginEmail(' 0101 '), '101@' + studentDomain);
  assert.equal(app.loginEmail(' danisman@okul.example '), 'danisman@okul.example');
});

test('creates, resumes, updates and resets accounts', async () => {
  const users = [{ id: 'c', email: 'c@x', role: 'counselor' }, { id: 'half', email: '102@' + studentDomain }];
  const seenHeaders = [];
  const server = createServer(async (request, response) => {
    let text = '';
    for await (const part of request) text += part;
    const body = JSON.parse(text);
    seenHeaders.push(request.headers);
    const reply = (status, value) => response.writeHead(status).end(value === undefined ? '' : JSON.stringify(value));
    const path = request.url;
    if (request.headers.apikey !== 'sb_secret_x') return reply(401, {});
    if (path.endsWith('/account_by_email')) {
      const user = users.find((u) => u.email === body.p_email);
      return reply(200, user ? { id: user.id, role: user.role ?? null, ready: !!user.details } : null);
    }
    if (path.endsWith('/open_deletion_requests'))
      return reply(200, [{ name: 'Çiğdem Örnek', info: { class: '9', section: 'A', number: '101' }, at: '2026-12-25T22:00:00Z' }]);
    if (path.endsWith('/student_summary')) return reply(200, { name: users.find((u) => u.id === body.p_id).email });
    if (path.endsWith('/delete_student_records')) {
      users.find((u) => u.id === body.p_id).cleared = true;
      return reply(204);
    }
    if (request.method === 'DELETE') {
      const index = users.findIndex((u) => path.endsWith('/' + u.id));
      // Like the database, refuse while records still point to the user.
      if (!users[index].cleared) return reply(500, {});
      users.splice(index, 1);
      return reply(200, {});
    }
    if (path.endsWith('/save_student')) {
      Object.assign(users.find((u) => u.id === body.p_id), { role: 'student', details: body });
      return reply(204);
    }
    if (request.method === 'PUT') return reply(200, Object.assign(users.find((u) => path.endsWith('/' + u.id)), body));
    const user = { id: 'new' + users.length, ...body };
    users.push(user);
    return reply(200, user);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  try {
    const url = `http://127.0.0.1:${server.address().port}/`;
    const api = createApi(url, 'sb_secret_x');
    const students = readList(Buffer.from(list));
    const given = new Map();
    const keep = (student, password) => given.set(student.number, password);
    await assert.rejects(addStudents(api, students, 'none@x', keep), /danışman/);
    assert.equal(users.length, 2);
    assert.deepEqual(await addStudents(api, students, 'c@x', keep), { created: 2, updated: 0 });
    const user = (number) => users.find((u) => u.email === `${number}@${studentDomain}`);
    for (const number of ['101', '102']) {
      assert.equal(user(number).password, given.get(number));
      assert.equal(user(number).user_metadata.temporary_password, true);
    }
    assert.equal(user('101').email_confirm, true);
    assert.equal(user('101').details.p_counselor, 'c');

    // A second run must not lock out students who already chose a password.
    given.clear();
    students[0].section = 'C';
    assert.deepEqual(await addStudents(api, students, 'c@x', keep), { created: 0, updated: 2 });
    assert.equal(given.size, 0);
    assert.equal(user('101').details.p_section, 'C');

    const fresh = await resetPassword(api, '0101');
    assert.equal(user('101').password, fresh);
    await assert.rejects(resetPassword(api, '999'), /bulunamadı/);
    users.push({ id: 'old', email: 'deneme@x', role: 'student' });
    assert.deepEqual(await listRequests(api), ['Çiğdem Örnek, 9/A, okul no 101. Son gün: 2 Ocak 2027']);
    const before = users.length;
    let shown;
    assert.equal(await deleteStudent(api, '101', (summary) => { shown = summary; return false; }), false);
    assert.equal(shown.name, '101@' + studentDomain);
    assert.ok(users.length === before && !user('101').cleared);
    for (const login of ['0101', 'deneme@x']) assert.equal(await deleteStudent(api, login, () => true), true);
    assert.deepEqual(users.map((u) => u.id), ['c', 'half']);
    for (const login of ['101', 'c@x']) await assert.rejects(deleteStudent(api, login, () => true), /bulunamadı/);
    assert.ok(seenHeaders.every((h) => !h.authorization));
    await assert.rejects(createApi(url, 'wrong')('/x', {}), /anahtarı/);
  } finally {
    server.close();
  }
});

test('temporary passwords differ and avoid look-alikes', () => {
  const many = new Set(Array.from({ length: 500 }, temporaryPassword));
  assert.equal(many.size, 500);
  for (const password of many) assert.match(password, /^[a-hjkmnp-z2-9]{10}$/);
});
