export type VideoTopic = 'Duygular ve stres' | 'İletişim' | 'Çalışma alışkanlıkları';

export type Video = {
  id: string;
  title: string;
  speaker: string;
  topic: VideoTopic;
  grades: readonly number[];
  youtubeId: string;
};

export const grades = [9, 10, 11, 12];

export const topics: readonly VideoTopic[] = [
  'Duygular ve stres',
  'İletişim',
  'Çalışma alışkanlıkları',
];

export const videoPool: readonly Video[] = [
  {
    id: 'stress',
    title: 'Strese başka bir açıdan bakmak',
    speaker: 'Kelly McGonigal',
    topic: 'Duygular ve stres',
    grades: [11, 12],
    youtubeId: 'RcGyVTAoXEU',
  },
  {
    id: 'introverts',
    title: 'İçe dönük olmanın gücü',
    speaker: 'Susan Cain',
    topic: 'Duygular ve stres',
    grades: [9, 10],
    youtubeId: 'c0KYU2j0TM4',
  },
  {
    id: 'speaking',
    title: 'Dinlenmek için nasıl konuşmalı?',
    speaker: 'Julian Treasure',
    topic: 'İletişim',
    grades: [9, 10, 11, 12],
    youtubeId: 'eIho2S0ZahI',
  },
  {
    id: 'procrastination',
    title: 'Erteleme alışkanlığı nasıl işler?',
    speaker: 'Tim Urban',
    topic: 'Çalışma alışkanlıkları',
    grades: [10, 11, 12],
    youtubeId: 'arj7oStGLkU',
  },
  {
    id: 'grit',
    title: 'Bir hedefe doğru ilerlemek',
    speaker: 'Angela Lee Duckworth',
    topic: 'Çalışma alışkanlıkları',
    grades: [9, 11, 12],
    youtubeId: 'H14bBuluwB8',
  },
];

export function normalize(value: string) {
  return value.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('ı', 'i');
}

export function filterVideos(query: string, grade: number | null) {
  const words = normalize(query.trim()).split(/\s+/);
  return videoPool.filter(video => {
    if (grade !== null && !video.grades.includes(grade)) return false;
    const content = normalize([video.title, video.speaker, video.topic].join(' '));
    return words.every(word => content.includes(word));
  });
}
