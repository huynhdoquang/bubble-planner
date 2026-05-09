// data.jsx — categories, task library, seed day
// Schema v3
//   day: { date, tasks: [{id, taskId, startMin, duration}], memo: {mood, text} }
//   library task: { id, name, icon, categoryId }

const CATEGORIES = [
  { id: 'work',    name: 'Work',    ja: '仕事', c1: 'var(--c-work)',    c2: 'var(--c-work-2)' },
  { id: 'body',    name: 'Body',    ja: '体',   c1: 'var(--c-body)',    c2: 'var(--c-body-2)' },
  { id: 'mind',    name: 'Mind',    ja: '心',   c1: 'var(--c-mind)',    c2: 'var(--c-mind-2)' },
  { id: 'connect', name: 'Connect', ja: '縁',   c1: 'var(--c-connect)', c2: 'var(--c-connect-2)' },
  { id: 'rest',    name: 'Rest',    ja: '休',   c1: 'var(--c-rest)',    c2: 'var(--c-rest-2)' },
  { id: 'create',  name: 'Create',  ja: '創',   c1: 'var(--c-create)',  c2: 'var(--c-create-2)' },
];
const CAT_BY_ID = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));

// Library — 16 starter tasks
const TASK_LIBRARY = [
  { id: 't_focus',     name: 'Deep Focus',  icon: '✦', categoryId: 'work' },
  { id: 't_meeting',   name: 'Meeting',     icon: '◇', categoryId: 'work' },
  { id: 't_email',     name: 'Inbox',       icon: '✉', categoryId: 'work' },
  { id: 't_review',    name: 'Review',      icon: '☱', categoryId: 'work' },

  { id: 't_run',       name: 'Run',         icon: '➶', categoryId: 'body' },
  { id: 't_yoga',      name: 'Stretch',     icon: '☯', categoryId: 'body' },
  { id: 't_meal',      name: 'Meal',        icon: '◍', categoryId: 'body' },

  { id: 't_read',      name: 'Read',        icon: '冊', categoryId: 'mind' },
  { id: 't_journal',   name: 'Journal',     icon: '筆', categoryId: 'mind' },
  { id: 't_meditate',  name: 'Meditate',    icon: '◯', categoryId: 'mind' },

  { id: 't_call',      name: 'Call',        icon: '☏', categoryId: 'connect' },
  { id: 't_dinner',    name: 'Dinner',      icon: '盃', categoryId: 'connect' },

  { id: 't_nap',       name: 'Nap',         icon: '☾', categoryId: 'rest' },
  { id: 't_walk',      name: 'Walk',        icon: '➴', categoryId: 'rest' },

  { id: 't_sketch',    name: 'Sketch',      icon: '✎', categoryId: 'create' },
  { id: 't_music',     name: 'Music',       icon: '♪', categoryId: 'create' },
];

// Seed day — moderate, 7 tasks across morning/afternoon/evening, one overlap
const SEED_DAY = {
  date: '2026-05-09',
  tasks: [
    { id: 'a1', taskId: 't_run',      startMin: 6*60+30,  duration: 45 },   // 06:30-07:15
    { id: 'a2', taskId: 't_meal',     startMin: 7*60+30,  duration: 30 },   // 07:30-08:00
    { id: 'a3', taskId: 't_focus',    startMin: 9*60,     duration: 90 },   // 09:00-10:30
    { id: 'a4', taskId: 't_email',    startMin: 10*60+15, duration: 30 },   // 10:15-10:45 overlaps focus
    { id: 'a5', taskId: 't_meeting',  startMin: 11*60,    duration: 45 },   // 11:00-11:45

    { id: 'b1', taskId: 't_meal',     startMin: 12*60+30, duration: 30 },   // 12:30-13:00
    { id: 'b2', taskId: 't_focus',    startMin: 13*60+15, duration: 105 },  // 13:15-15:00
    { id: 'b3', taskId: 't_walk',     startMin: 15*60+15, duration: 30 },   // 15:15-15:45
    { id: 'b4', taskId: 't_review',   startMin: 16*60,    duration: 60 },   // 16:00-17:00
    { id: 'b5', taskId: 't_call',     startMin: 17*60+15, duration: 30 },   // 17:15-17:45

    { id: 'c1', taskId: 't_dinner',   startMin: 18*60+30, duration: 75 },   // 18:30-19:45
    { id: 'c2', taskId: 't_read',     startMin: 20*60,    duration: 60 },   // 20:00-21:00
    { id: 'c3', taskId: 't_journal',  startMin: 21*60+15, duration: 15 },   // 21:15-21:30
    { id: 'c4', taskId: 't_meditate', startMin: 22*60,    duration: 15 },   // 22:00-22:15
  ],
  memo: { mood: '🍵', text: 'Sương sớm, chạy quanh hồ. Chiều khá tập trung; tối định đọc tiếp Tanizaki.' },
};

// Helpers
const fmtTime = (mins) => {
  const m = ((mins % (24*60)) + 24*60) % (24*60);
  return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
};
const fmtDuration = (mins) => {
  const h = Math.floor(mins/60), m = mins%60;
  if (h && m) return `${h}h${String(m).padStart(2,'0')}`;
  if (h) return `${h}h`;
  return `${m}p`;
};
const snap15 = (m) => Math.round(m/15)*15;

const BUCKETS = [
  { id: 'morning',   name: 'Sáng',   ja: 'ASA',   startHour: 6,  endHour: 12 },
  { id: 'afternoon', name: 'Chiều',  ja: 'HIRU',  startHour: 12, endHour: 18 },
  { id: 'evening',   name: 'Tối',    ja: 'YORU',  startHour: 18, endHour: 24 },
];

const MOODS = ['🌱','🍵','🌙','☔','🔥','◯'];

// Storage key
const STORAGE_KEY = 'bubble_planner_v3';

// Pick a fresh id
const newId = () => 'x' + Math.random().toString(36).slice(2, 9);

Object.assign(window, {
  CATEGORIES, CAT_BY_ID, TASK_LIBRARY, SEED_DAY,
  fmtTime, fmtDuration, snap15, BUCKETS, MOODS, STORAGE_KEY, newId,
});
