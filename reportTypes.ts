/** What Tosbi does after a report: emergency help, the counselor, or a video first. */
export type Route = 'urgent' | 'counselor' | 'video';

// Keep in step with supabase/functions/rate-report/index.ts and the check in supabase/migrations.
// reportTypes.test.mjs compares all three.
export const reportTypes: Readonly<Record<string, { label: string; route: Route }>> = {
  self_harm: { label: 'Kendine zarar verme riski', route: 'urgent' },
  abuse: { label: 'İstismar veya ihmal', route: 'urgent' },
  threat: { label: 'Tehdit, şantaj veya silah', route: 'urgent' },
  physical_bullying: { label: 'Fiziksel zorbalık', route: 'counselor' },
  psychological_bullying: { label: 'Psikolojik zorbalık', route: 'counselor' },
  cyberbullying: { label: 'Siber zorbalık', route: 'counselor' },
  sexual_harassment: { label: 'Cinsel içerikli rahatsız edilme', route: 'counselor' },
  fight: { label: 'Kavga', route: 'counselor' },
  exclusion: { label: 'Dışlanma veya ayrımcılık', route: 'counselor' },
  family: { label: 'Aile sorunu', route: 'counselor' },
  grief: { label: 'Kayıp ve yas', route: 'counselor' },
  substance: { label: 'Madde veya alkol kullanımı', route: 'counselor' },
  eating_body: { label: 'Yeme ve beden algısı sorunları', route: 'counselor' },
  other: { label: 'Diğer', route: 'counselor' },
  academic_anxiety: { label: 'Akademik kaygı', route: 'video' },
  low_confidence: { label: 'Özgüven eksikliği', route: 'video' },
  friendship: { label: 'Arkadaşlık sorunu', route: 'video' },
  loneliness: { label: 'Yalnızlık ve okula uyum', route: 'video' },
  motivation: { label: 'Motivasyon ve erteleme', route: 'video' },
  anger: { label: 'Öfke kontrolü', route: 'video' },
  sleep_screen: { label: 'Uyku ve ekran süresi', route: 'video' },
  future: { label: 'Gelecek ve meslek kaygısı', route: 'video' },
  regret: { label: 'Pişmanlık', route: 'video' },
  fear: { label: 'Korku', route: 'video' },
};
