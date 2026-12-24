export const teams = [
  {
    id: 'MUM',
    name: 'Mumbai Mariners',
    color: '#65b5ff',
    mark: 'M12 3v14m-4-9h8m-4 9c-5 0-7-3-7-6m7 6c5 0 7-3 7-6M3 13l2-3 3 2m13 1-2-3-3 2',
  },
  {
    id: 'BLR',
    name: 'Bengaluru Royals',
    color: '#ff647c',
    mark: 'm3 7 5 4 4-7 4 7 5-4-3 11H6L3 7Zm3 14h12',
  },
  {
    id: 'CHE',
    name: 'Chennai Kings',
    color: '#ffcd64',
    mark: 'm12 3 2.8 5.5 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.4l6.2-.9L12 3Z',
  },
  {
    id: 'KOL',
    name: 'Kolkata Knights',
    color: '#be9aff',
    mark: 'm5 4 13 13m-5 0 5-5m-1 5 3 3M19 4 6 17m5 0-5-5m1 5-3 3',
  },
  {
    id: 'DEL',
    name: 'Delhi Falcons',
    color: '#53e1d5',
    mark: 'm3 5 7 5 2 9 2-9 7-5-3 9-4 1m-4 0-4-1-3-9',
  },
];

export const extraTeams = [
  ['HYD', 'Hyderabad Hawks', '#ff8a3d', 66],
  ['PUN', 'Punjab Panthers', '#f2557a', 88.5],
  ['JAI', 'Jaipur Jaguars', '#ff70c6', 74.5],
  ['LKO', 'Lucknow Lions', '#8bd450', 95],
  ['AHM', 'Ahmedabad Aces', '#d9c7a0', 79],
].map(([id, name, color, purse]) => ({ id, name, color, purse }));

export const users = {
  MUM: 'harshad',
  BLR: 'rohan_k',
  CHE: 'arjun_v',
  KOL: 'neha_r',
  DEL: 'vikram_s',
  HYD: 'aisha_m',
  PUN: 'gurpreet_s',
  JAI: 'meera_j',
  LKO: 'faiz_a',
  AHM: 'dhruv_p',
};

export const HOST = 'harshad';

export const lots = [
  {
    number: 7,
    first: 'Jasprit',
    last: 'Bumrah',
    role: 'Fast bowler',
    country: 'India',
    style: 'Right-arm fast',
    base: 2,
    image: 'bumrah',
    initials: 'JB',
  },
  {
    number: 8,
    first: 'Sam',
    last: 'Curran',
    role: 'All-rounder',
    country: 'England',
    style: 'Left-arm seam · Left-hand bat',
    base: 2,
    image: 'curran',
    initials: 'SC',
  },
  {
    number: 9,
    first: 'Mohammed',
    last: 'Shami',
    role: 'Fast bowler',
    country: 'India',
    style: 'Right-arm fast',
    base: 2,
    image: 'shami',
    initials: 'MS',
  },
];

// Extra profile details, matched to each lot by image name
export const profiles = {
  bumrah: {
    born: '1993-12-06',
    primary: 'Fast Bowler',
    secondary: 'Lower-order Batter',
    bat: 'Right-hand bat',
    bowl: 'Right-arm fast',
  },
  curran: {
    born: '1998-06-03',
    primary: 'All-rounder',
    secondary: 'Fast Bowler',
    bat: 'Left-hand bat',
    bowl: 'Left-arm fast-medium',
  },
  shami: {
    born: '1990-09-03',
    primary: 'Fast Bowler',
    secondary: 'Lower-order Batter',
    bat: 'Right-hand bat',
    bowl: 'Right-arm fast-medium',
  },
};

export const startingSquad = [
  {
    name: 'Rohit Sharma',
    born: '1987-04-30',
    bat: 'Right-hand bat',
    bowl: 'Right-arm off break',
    initials: 'RS',
    role: 'Batter',
    country: 'India',
    style: 'Right-hand bat',
    price: 11,
  },
  {
    name: 'Suryakumar Yadav',
    born: '1990-09-14',
    bat: 'Right-hand bat',
    bowl: 'Right-arm medium / off break',
    initials: 'SY',
    role: 'Batter',
    country: 'India',
    style: 'Right-hand bat',
    price: 8,
  },
  {
    name: 'Trent Boult',
    born: '1989-07-22',
    bat: 'Right-hand bat',
    bowl: 'Left-arm fast-medium',
    initials: 'TB',
    role: 'Fast bowler',
    country: 'New Zealand',
    style: 'Left-arm fast',
    price: 7.5,
  },
  {
    name: 'Ishan Kishan',
    born: '1998-07-18',
    bat: 'Left-hand bat',
    initials: 'IK',
    role: 'Wicketkeeper',
    country: 'India',
    style: 'Left-hand bat',
    price: 6,
  },
  {
    name: 'Tim David',
    born: '1996-03-16',
    bat: 'Right-hand bat',
    bowl: 'Right-arm off break',
    initials: 'TD',
    role: 'Batter',
    country: 'Australia',
    style: 'Right-hand bat',
    price: 4,
  },
];

export const categories = [
  'Marquee',
  'Batters',
  'All-rounders',
  'Wicketkeepers',
  'Fast Bowlers',
  'Spinners',
];

export const roles = [
  'All',
  'Batter',
  'All-rounder',
  'Wicketkeeper',
  'Fast Bowler',
  'Spinner',
];

export const INITIAL_RIVAL_PURSES = [74, 81.5, 69, 90];

export const INITIAL_READY = {
  CHE: true,
  DEL: true,
  PUN: true,
  LKO: true,
};

export const money = (v) => `₹${v.toFixed(2)}`;

export const increment = (v) => {
  const l = Math.round(v * 100);
  return (l <= 100 ? 5 : l <= 200 ? 10 : l <= 500 ? 20 : l <= 1000 ? 25 : 50) / 100;
};

export const born = (x) => x.born ?? profiles[x.image]?.born ?? '1995-01-01';

export const getAge = (dateStr) =>
  Math.floor((Date.now() - new Date(dateStr).getTime()) / 315576e5);

export function details(lot) {
  const p = profiles[lot.image];
  const age = getAge(p.born);
  return [
    ['Full name', `${lot.first} ${lot.last}`],
    ['Age', `${age} years`],
    ['Nationality', lot.country],
    ['Player type', lot.country === 'India' ? 'Indian' : 'Overseas'],
    ['Primary role', p.primary],
    ['Secondary role', p.secondary],
    ['Batting style', p.bat],
    ['Bowling style', p.bowl],
    ['Player status', 'Capped'],
    ['Auction category', 'Marquee'],
    ['Base price', `${money(lot.base)} Cr`],
  ].filter(([, value]) => value);
}

export const sorters = {
  cost: (a, b) => a.price - b.price,
  name: (a, b) => a.name.localeCompare(b.name),
  age: (a, b) => born(b).localeCompare(born(a)),
};

export const turn = (list, by) =>
  list.length ? [...list.slice(by % list.length), ...list.slice(0, by % list.length)] : [];

export function tiltCard(e) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 16}deg`);
  e.currentTarget.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 12}deg`);
}

export function untiltCard(e) {
  e.currentTarget.style.setProperty('--rx', '0deg');
  e.currentTarget.style.setProperty('--ry', '0deg');
}
