/** Class, section and school number. Null until the school has added them. */
export type StudentInfo = { class: string; section: string; number: string };

export function studentInfoText(info: StudentInfo | null | undefined) {
  return info ? `${info.class}/${info.section} · Okul no ${info.number}` : '';
}

/**
 * Students sign in with their school number. Supabase Auth needs an email, so the number becomes an address
 * that can never receive mail. scripts/ogrenciler.mjs creates the accounts with the same address.
 */
export const studentDomain = 'ogrenci.okulda-ben.invalid';

export function loginEmail(value: string) {
  const text = value.trim();
  return /^[0-9]+$/.test(text) ? `${text.replace(/^0+/, '')}@${studentDomain}` : text;
}
