// data.js — categories, task library, seed day, helpers
// Schema v4: { days: { [date]: { date, tasks, memo } }, currentDate, library }

// Japanese wabi-sabi palette — muted, earthy oklch literals
// 藍(ai) 錆(sabi) 苔(koke) 鴇(toki) 藤(fuji) 琥珀(kohaku)
export const CATEGORIES = [
  { id: 'work',    name: 'Công việc', ja: '仕事', c1: 'oklch(48% 0.072 240)', c2: 'oklch(33% 0.060 238)' },
  { id: 'body',    name: 'Thể chất',  ja: '体',   c1: 'oklch(52% 0.080 30)',  c2: 'oklch(37% 0.068 26)'  },
  { id: 'mind',    name: 'Tâm trí',   ja: '心',   c1: 'oklch(50% 0.066 145)', c2: 'oklch(35% 0.055 142)' },
  { id: 'connect', name: 'Kết nối',   ja: '縁',   c1: 'oklch(58% 0.072 10)',  c2: 'oklch(41% 0.062 8)'   },
  { id: 'rest',    name: 'Nghỉ ngơi', ja: '休',   c1: 'oklch(50% 0.068 290)', c2: 'oklch(35% 0.058 288)' },
  { id: 'create',  name: 'Sáng tạo',  ja: '創',   c1: 'oklch(61% 0.090 70)',  c2: 'oklch(44% 0.078 67)'  },
];

export const CAT_BY_ID = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));

// Color swatches for category editor — Japanese traditional colour names
export const COLOR_SWATCHES = [
  { c1: 'oklch(48% 0.072 240)', c2: 'oklch(33% 0.060 238)', name: '藍' },   // ai – indigo
  { c1: 'oklch(44% 0.082 222)', c2: 'oklch(30% 0.070 220)', name: '紺' },   // kon – navy
  { c1: 'oklch(48% 0.070 192)', c2: 'oklch(33% 0.058 190)', name: '青磁' }, // seiji – celadon
  { c1: 'oklch(52% 0.080 30)',  c2: 'oklch(37% 0.068 26)',  name: '錆' },   // sabi – rust
  { c1: 'oklch(55% 0.085 18)',  c2: 'oklch(39% 0.075 15)',  name: '茜' },   // akane – madder
  { c1: 'oklch(50% 0.066 145)', c2: 'oklch(35% 0.055 142)', name: '苔' },   // koke – moss
  { c1: 'oklch(47% 0.075 128)', c2: 'oklch(33% 0.064 126)', name: '萌黄' }, // moegi – spring green
  { c1: 'oklch(58% 0.072 10)',  c2: 'oklch(41% 0.062 8)',   name: '鴇' },   // toki – flamingo
  { c1: 'oklch(55% 0.078 355)', c2: 'oklch(38% 0.065 352)', name: '珊瑚' }, // sango – coral
  { c1: 'oklch(50% 0.068 290)', c2: 'oklch(35% 0.058 288)', name: '藤' },   // fuji – wisteria
  { c1: 'oklch(47% 0.072 305)', c2: 'oklch(32% 0.062 303)', name: '菫' },   // sumire – violet
  { c1: 'oklch(61% 0.090 70)',  c2: 'oklch(44% 0.078 67)',  name: '琥珀' }, // kohaku – amber
  { c1: 'oklch(58% 0.095 55)',  c2: 'oklch(41% 0.082 52)',  name: '柿' },   // kaki – persimmon
  { c1: 'oklch(60% 0.088 85)',  c2: 'oklch(43% 0.076 82)',  name: '山吹' }, // yamabuki – gold
  { c1: 'oklch(50% 0.020 65)',  c2: 'oklch(36% 0.016 60)',  name: '鼠' },   // nezumi – grey
];

export const TASK_LIBRARY = [
  { id: 't_focus',     name: 'Tập trung',  icon: '✦', categoryId: 'work' },
  { id: 't_meeting',   name: 'Họp',        icon: '◇', categoryId: 'work' },
  { id: 't_email',     name: 'Email',      icon: '✉', categoryId: 'work' },
  { id: 't_review',    name: 'Review',     icon: '☱', categoryId: 'work' },

  { id: 't_run',       name: 'Chạy bộ',   icon: '➶', categoryId: 'body' },
  { id: 't_yoga',      name: 'Giãn cơ',   icon: '☯', categoryId: 'body' },
  { id: 't_meal',      name: 'Ăn',        icon: '◍', categoryId: 'body' },

  { id: 't_read',      name: 'Đọc sách',  icon: '冊', categoryId: 'mind' },
  { id: 't_journal',   name: 'Nhật ký',   icon: '筆', categoryId: 'mind' },
  { id: 't_meditate',  name: 'Thiền',     icon: '◯', categoryId: 'mind' },

  { id: 't_call',      name: 'Gọi điện',  icon: '☏', categoryId: 'connect' },
  { id: 't_dinner',    name: 'Ăn tối',    icon: '盃', categoryId: 'connect' },

  { id: 't_nap',       name: 'Ngủ trưa',  icon: '☾', categoryId: 'rest' },
  { id: 't_walk',      name: 'Đi bộ',     icon: '➴', categoryId: 'rest' },

  { id: 't_sketch',    name: 'Vẽ',        icon: '✎', categoryId: 'create' },
  { id: 't_music',     name: 'Âm nhạc',   icon: '♪', categoryId: 'create' },
];

export const SEED_DAY = {
  date: '2026-05-09',
  tasks: [
    { id: 'a1', taskId: 't_run',      startMin: 6*60+30,  duration: 45 },
    { id: 'a2', taskId: 't_meal',     startMin: 7*60+30,  duration: 30 },
    { id: 'a3', taskId: 't_focus',    startMin: 9*60,     duration: 90 },
    { id: 'a4', taskId: 't_email',    startMin: 10*60+15, duration: 30 },
    { id: 'a5', taskId: 't_meeting',  startMin: 11*60,    duration: 45 },

    { id: 'b1', taskId: 't_meal',     startMin: 12*60+30, duration: 30 },
    { id: 'b2', taskId: 't_focus',    startMin: 13*60+15, duration: 105 },
    { id: 'b3', taskId: 't_walk',     startMin: 15*60+15, duration: 30 },
    { id: 'b4', taskId: 't_review',   startMin: 16*60,    duration: 60 },
    { id: 'b5', taskId: 't_call',     startMin: 17*60+15, duration: 30 },

    { id: 'c1', taskId: 't_dinner',   startMin: 18*60+30, duration: 75 },
    { id: 'c2', taskId: 't_read',     startMin: 20*60,    duration: 60 },
    { id: 'c3', taskId: 't_journal',  startMin: 21*60+15, duration: 15 },
    { id: 'c4', taskId: 't_meditate', startMin: 22*60,    duration: 15 },
  ],
  memo: { mood: '🍵', text: 'Sương sớm, chạy quanh hồ. Chiều khá tập trung; tối định đọc tiếp Tanizaki.' },
};

export const BUCKETS = [
  { id: 'morning',   name: 'Sáng',   ja: 'ASA',   startHour: 6,  endHour: 12 },
  { id: 'afternoon', name: 'Chiều',  ja: 'HIRU',  startHour: 12, endHour: 18 },
  { id: 'evening',   name: 'Tối',    ja: 'YORU',  startHour: 18, endHour: 24 },
];

// Build bucket array — each bucket has independent start/end (gaps allowed)
export function getBuckets({
  morningStart   = 6,  morningEnd   = 12,
  afternoonStart = 12, afternoonEnd = 18,
  eveningStart   = 18, eveningEnd   = 24,
} = {}) {
  return [
    { id: 'morning',   name: 'Sáng',  ja: 'ASA',  startHour: morningStart,   endHour: morningEnd   },
    { id: 'afternoon', name: 'Chiều', ja: 'HIRU', startHour: afternoonStart, endHour: afternoonEnd },
    { id: 'evening',   name: 'Tối',   ja: 'YORU', startHour: eveningStart,   endHour: eveningEnd   },
  ];
}

// App themes — wabi-sabi palette
export const THEMES = [
  { id: 'dark', label: '暗', sub: 'Dark',  bg: 'oklch(20% 0.014 55)', accent: 'oklch(76% 0.11 78)' },
  { id: 'cha',  label: '茶', sub: 'Cha',   bg: 'oklch(16% 0.022 46)', accent: 'oklch(72% 0.14 62)' },
  { id: 'sumi', label: '墨', sub: 'Sumi',  bg: 'oklch(13% 0.010 228)', accent: 'oklch(70% 0.10 198)' },
  { id: 'hiru', label: '昼', sub: 'Hiru',  bg: 'oklch(95% 0.008 80)', accent: 'oklch(52% 0.13 70)' },
];

export const STORAGE_KEY    = 'bubble_planner_v4';
export const STORAGE_KEY_V3 = 'bubble_planner_v3';

export const fmtTime = (mins) => {
  const m = ((mins % (24*60)) + 24*60) % (24*60);
  return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
};

export const fmtDuration = (mins) => {
  const h = Math.floor(mins/60), m = mins%60;
  if (h && m) return `${h}h${String(m).padStart(2,'0')}`;
  if (h) return `${h}h`;
  return `${m}p`;
};

export const snap15 = (m) => Math.round(m/15)*15;

export const newId = () => 'x' + Math.random().toString(36).slice(2, 9);

export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};

export const addDays = (dateStr, n) => {
  const [y, mo, dy] = dateStr.split('-').map(Number);
  const d = new Date(y, mo - 1, dy + n);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
};

export const emptyDay = (date) => ({ date, tasks: [], memo: { mood: '', text: '' } });
