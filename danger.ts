// Clear statements about suicide or self-harm get the emergency numbers at once, even when the server does not answer.
// Keep in step with supabase/functions/rate-report/index.ts.
const danger =
  /intihar|(kendimi|canima) (oldur|kiy|as(mak|acag|icam))|kendime zarar|kendimi kes(iyor|mek|tim)|(olmek|yasamak) ist(iyorum|emiyorum)|bileklerimi/;

// Turkish letters are reduced to plain ones, because many students type without them.
export function isDanger(message: string) {
  const text = message
    .replace(/[İIı]/g, 'i')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
  return danger.test(text);
}
