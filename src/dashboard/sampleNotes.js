import mountain from '../assets/demo/mountain.svg'
import windowScene from '../assets/demo/rainy-window.svg'
import tea from '../assets/demo/tea-cup.svg'

function sample(id, title, content, date, options = {}) {
  const timestamp = date + 'T10:00:00Z'
  return {
    id,
    title,
    content,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
    isPinned: false,
    isFavorite: false,
    checklist: [],
    image: null,
    ...options,
  }
}
export const sampleNotes = [
  sample('weekly', 'Weekly priorities', '', '2025-01-20', {
    isPinned: true,
    checklist: ['Review designs', 'Plan sprint', 'Call team'],
  }),
  sample(
    'diu360',
    'DIU360 ideas',
    'A campus book exchange platform for DIU students to buy, sell, and swap books easily within the university.',
    '2025-01-18',
    { isPinned: true, isFavorite: true },
  ),
  sample(
    'weekend',
    'Weekend trip',
    'Planning a short trip to Sajek this weekend. Hoping to catch the sunrise from the hills.',
    '2025-01-15',
    { isPinned: true, isFavorite: true, image: mountain },
  ),
  sample(
    'reading',
    'Reading list',
    '•  Atomic Habits\n•  Deep Work',
    '2025-01-12',
    { isFavorite: true },
  ),
  sample(
    'supabase',
    'Supabase notes',
    'Row Level Security (RLS) lets you control which rows a user can access in a table.',
    '2025-01-10',
  ),
  sample(
    'journal',
    'মনের কথা',
    'আজ বিকেলে বৃষ্টি হলো।\nজানালার পাশে বসে চা খেলাম।',
    '2025-01-08',
    { isFavorite: true, image: windowScene, lang: 'bn' },
  ),
  sample(
    'roadmap',
    'Project roadmap',
    'Learn React routing, then connect a small practice app to Supabase.',
    '2025-01-07',
  ),
  sample(
    'design',
    'Design inspiration',
    'Pair serif typography with quiet paper textures and vintage botanical illustrations.',
    '2025-01-06',
    { image: tea },
  ),
  sample(
    'thoughts',
    'ছোট ছোট ভাবনা',
    'প্রতিদিন নতুন কিছু শেখার চেষ্টা করি।\nছোট ছোট অভ্যাসই বড় পরিবর্তন নিয়ে আসে।',
    '2025-01-05',
    { lang: 'bn' },
  ),
  sample('study', 'Study plan', '', '2025-01-04', {
    checklist: ['Practice hooks', 'Read a chapter', 'Review flashcards'],
  }),
  sample(
    'meeting',
    'Meeting notes',
    'Review the first draft with the team.',
    '2024-12-21',
    { deletedAt: '2024-12-22T10:00:00Z' },
  ),
  sample(
    'shopping',
    'Shopping list',
    '•  Coffee beans\n•  Notebook',
    '2024-12-19',
    { deletedAt: '2024-12-20T10:00:00Z' },
  ),
  sample(
    'trips',
    'Trip ideas',
    'Watch the sunrise from the trail.',
    '2024-12-17',
    { deletedAt: '2024-12-18T10:00:00Z', image: mountain },
  ),
]
