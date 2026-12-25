/**
 * Okulun öğrenci listesinden hesap açar. Yalnızca güvenilir bir bilgisayarda çalıştır.
 *   node scripts/ogrenciler.mjs ekle ogrenciler/liste.csv danisman@okul.example
 *   node scripts/ogrenciler.mjs sifre 101
 *   node scripts/ogrenciler.mjs talepler
 *   node scripts/ogrenciler.mjs sil 101
 * Kullanımı docs/ISLETIM.md anlatır. Liste ve şifre dosyaları Git dışındaki ogrenciler/ klasöründe kalır.
 */
import { randomInt } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

// Must match studentInfo.ts, which turns the school number into the same address at sign-in.
export const studentDomain = 'ogrenci.okulda-ben.invalid';
const outputFolder = 'ogrenciler';

/** Ten characters without look-alikes such as 0/o and 1/l. */
export function temporaryPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: 10 }, () => letters[randomInt(letters.length)]).join('');
}

const headers = {
  name: ['ad soyad', 'adi soyadi', 'ad', 'isim'],
  class: ['sinif', 'sinifi'],
  section: ['sube', 'subesi'],
  number: ['okul no', 'okul numarasi', 'numara', 'no'],
};
const plain = (text) => text.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replaceAll('ı', 'i').replace(/\s+/g, ' ').trim();

/** Excel saves Turkish CSV files as UTF-8 or Windows-1254, usually with semicolons. */
export function readList(bytes) {
  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder('windows-1254').decode(bytes);
  }
  const lines = text.split(/\r?\n/);
  const separator = [';', '\t', ','].find((mark) => lines[0].includes(mark)) ?? ';';
  const cells = (line) => line.split(separator).map((cell) => cell.trim().replace(/^"(.*)"$/, '$1').trim());
  const titles = cells(lines[0]).map(plain);
  const column = Object.fromEntries(
    Object.entries(headers).map(([key, names]) => [key, titles.findIndex((title) => names.includes(title))]),
  );
  if (Object.values(column).includes(-1))
    throw new Error('İlk satırda şu başlıklar olmalı: ad soyad;sınıf;şube;okul no');

  const students = [];
  const problems = [];
  const seen = new Map();
  lines.slice(1).forEach((line, index) => {
    if (!line.replaceAll(separator, '').trim()) return;
    const row = index + 2;
    const values = cells(line);
    if (values.length !== titles.length) return problems.push(`${row}. satırda sütun sayısı başlıktan farklı.`);
    const get = (key) => values[column[key]].replace(/\s+/g, ' ');
    const student = {
      name: get('name'), class: get('class'), section: get('section'), number: get('number').replace(/^0+/, ''),
    };
    if (!student.name || student.name.length > 100) problems.push(`${row}. satırda ad soyad eksik veya çok uzun.`);
    if (!student.class || student.class.length > 10) problems.push(`${row}. satırda sınıf eksik veya çok uzun.`);
    if (!student.section || student.section.length > 10) problems.push(`${row}. satırda şube eksik veya çok uzun.`);
    if (!/^[1-9][0-9]{0,9}$/.test(student.number)) problems.push(`${row}. satırda okul numarası geçersiz.`);
    else if (seen.has(student.number))
      problems.push(`${row}. satırdaki okul numarası ${seen.get(student.number)}. satırda da var.`);
    else seen.set(student.number, row);
    students.push(student);
  });
  if (!students.length && !problems.length) problems.push('Listede öğrenci yok.');
  if (problems.length) throw new Error(problems.join('\n'));
  return students;
}

export function createApi(url, key) {
  return async function api(path, body, method = 'POST') {
    const response = await fetch(url.replace(/\/+$/, '') + path, {
      method,
      headers: {
        apikey: key,
        // Only the older JWT keys may be sent as a bearer token.
        ...(key.startsWith('eyJ') && { Authorization: 'Bearer ' + key }),
        'Content-Type': 'application/json',
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    }).catch(() => {
      throw new Error("Supabase'e bağlanılamadı. İnternetini ve .env.local içindeki adresi kontrol et.");
    });
    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // A gateway error page. The status below is enough.
    }
    if (!response.ok) {
      const reason = data?.code ?? data?.error_code ?? '';
      throw new Error(response.status === 401 || response.status === 403
        ? 'Supabase anahtarı kabul edilmedi. Secret anahtarı kopyaladığını kontrol et.'
        : `Supabase hatası: ${response.status} ${reason} ${data?.message ?? data?.msg ?? ''}`.trim());
    }
    return data;
  };
}

const account = (api, email) => api('/rest/v1/rpc/account_by_email', { p_email: email });
const studentEmail = (number) => `${number}@${studentDomain}`;
// Test accounts from before the school number sign-in have an email.
const addressOf = (login) => (/^\d+$/.test(login) ? studentEmail(login.replace(/^0+/, '')) : login);
const secretFields = (password) => ({ password, user_metadata: { temporary_password: true } });

/** Safe to run again: finished accounts keep their password, a half-created one is completed. */
export async function addStudents(api, students, counselorEmail, onPassword) {
  const counselor = await account(api, counselorEmail);
  if (counselor?.role !== 'counselor') throw new Error('Bu e-postayla bir danışman hesabı bulunamadı.');
  let created = 0;
  let updated = 0;
  for (const student of students) {
    const email = studentEmail(student.number);
    const existing = await account(api, email);
    const password = temporaryPassword();
    let id = existing?.id;
    if (!id) {
      id = (await api('/auth/v1/admin/users', { email, email_confirm: true, ...secretFields(password) })).id;
    } else if (!existing.ready) {
      await api('/auth/v1/admin/users/' + id, secretFields(password), 'PUT');
    }
    await api('/rest/v1/rpc/save_student', {
      p_id: id, p_counselor: counselor.id, p_name: student.name, p_class: student.class,
      p_section: student.section, p_number: student.number,
    });
    if (existing?.ready) updated += 1;
    else {
      created += 1;
      onPassword(student, password);
    }
  }
  return { created, updated };
}

export async function resetPassword(api, number) {
  const existing = await account(api, studentEmail(number.replace(/^0+/, '')));
  if (existing?.role !== 'student') throw new Error('Bu okul numarasıyla öğrenci hesabı bulunamadı.');
  const password = temporaryPassword();
  await api('/auth/v1/admin/users/' + existing.id, secretFields(password), 'PUT');
  return password;
}

/** Permanent. Safe to run again when it stopped halfway. Reports sent without a name cannot be found or deleted. */
export async function deleteStudent(api, login, confirm) {
  const existing = await account(api, addressOf(login));
  if (existing?.role !== 'student') throw new Error('Bu bilgiyle öğrenci hesabı bulunamadı.');
  if (!(await confirm(await api('/rest/v1/rpc/student_summary', { p_id: existing.id })))) return false;
  await api('/rest/v1/rpc/delete_student_records', { p_id: existing.id });
  await api('/auth/v1/admin/users/' + existing.id, { should_soft_delete: false }, 'DELETE');
  return true;
}

const studentLine = (name, info) => name + (info ? `, ${info.class}/${info.section}, okul no ${info.number}` : '');

/** Students who asked for deletion in the app, oldest first, with the last day promised to them. */
export async function listRequests(api) {
  const day = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' });
  return (await api('/rest/v1/rpc/open_deletion_requests', {})).map(({ name, info, at }) =>
    `${studentLine(name, info)}. Son gün: ${day.format(new Date(Date.parse(at) + 7 * 24 * 60 * 60 * 1000))}`);
}

/** A hidden answer is for the key, which is typed each time, never stored and never shown. */
function ask(text, hidden = false) {
  return new Promise((resolve) => {
    const prompt = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    prompt.question(text, (value) => {
      prompt.close();
      if (hidden) process.stdout.write('\n');
      resolve(value.trim());
    });
    if (hidden) prompt._writeToOutput = () => undefined;
  });
}

async function main([command, first, second]) {
  if (!(command === 'ekle' && first && second) && !(command === 'sifre' && /^\d+$/.test(first ?? ''))
    && !(command === 'sil' && first) && command !== 'talepler')
    throw new Error('Kullanım:\n  node scripts/ogrenciler.mjs ekle ogrenciler/liste.csv danisman@okul.example'
      + '\n  node scripts/ogrenciler.mjs sifre 101\n  node scripts/ogrenciler.mjs talepler\n  node scripts/ogrenciler.mjs sil 101');
  const students = command === 'ekle' && readList(readFileSync(first));
  if (!process.env.EXPO_PUBLIC_SUPABASE_URL && existsSync('.env.local')) process.loadEnvFile('.env.local');
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  if (!url) throw new Error('.env.local içinde EXPO_PUBLIC_SUPABASE_URL bulunamadı.');
  if (students) console.log(`${students.length} öğrenci okundu.`);
  const api = createApi(url, await ask('Supabase secret anahtarı (yazarken görünmez): ', true));
  if (command === 'talepler') {
    const requests = await listRequests(api);
    console.log(requests.length ? requests.join('\n') : 'Bekleyen silme talebi yok.');
    return;
  }
  if (command === 'sil') {
    const deleted = await deleteStudent(api, first, async ({ name, info, reports, moods, meetings }) => {
      console.log('\n' + studentLine(name, info));
      console.log(`Hesapla birlikte ${reports} bildirim, ${moods} duygu kaydı ve ${meetings} görüşme talebi silinecek.`);
      console.log('Bu işlem geri alınamaz.');
      const answer = await ask('Emin misin? Silmek için EVET yaz: ');
      return answer.trim().toLocaleUpperCase('tr-TR') === 'EVET';
    });
    console.log(deleted ? 'Hesap ve kayıtları silindi.' : 'Vazgeçildi, hiçbir şey silinmedi.');
    return;
  }
  if (command === 'sifre') {
    console.log('Yeni geçici şifre: ' + (await resetPassword(api, first)));
    return;
  }
  mkdirSync(outputFolder, { recursive: true });
  const file = `${outputFolder}/sifreler-${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
  // The mark at the start makes Excel show Turkish letters correctly.
  let output = '\ufeffad soyad;sınıf;şube;okul no;geçici şifre\r\n';
  const result = await addStudents(api, students, second, (s, password) => {
    output += [s.name, s.class, s.section, s.number, password].join(';') + '\r\n';
    writeFileSync(file, output, { mode: 0o600 });
  });
  console.log(`${result.created} hesap açıldı, ${result.updated} öğrencinin bilgisi güncellendi.`);
  if (result.created) console.log(`Geçici şifreler: ${file}\nŞifreleri dağıttıktan sonra bu dosyayı sil.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    console.error('İşlem yarıda kaldıysa aynı komutu yeniden çalıştırabilirsin.');
    process.exitCode = 1;
  });
}
