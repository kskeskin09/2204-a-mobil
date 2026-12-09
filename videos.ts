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

// Demo öğrenciye örnek atamalar. Gerçek atamalar öğrenciye özel API'den gelecek.
const assignedIds = new Set(['introverts', 'speaking', 'procrastination']);

export const recommendedVideos = videoPool.filter((video) => assignedIds.has(video.id));
