export const YOUR_STARTING_PURSE = 86.5;

export const LOTS = [
  {
    id: 0,
    tabLabel: 'Lot #14 · A. Verma',
    lotNumber: 14,
    name: 'ARJUN VERMA',
    role: 'ALL-ROUNDER',
    nation: 'INDIA · RHB / RM',
    base: '₹2.00 Cr',
    bid: 14.5,
    teamCode: 'VGC',
    team: 'Vanguard Capitals (VGC)',
    img: '/images/player_arjun_verma.jpg',
  },
  {
    id: 1,
    tabLabel: 'Lot #15 · L. Thorne',
    lotNumber: 15,
    name: 'LIAM THORNE',
    role: 'FAST BOWLER',
    nation: 'AUSTRALIA · RF',
    base: '₹2.00 Cr',
    bid: 9.0,
    teamCode: 'TTS',
    team: 'Titan Strikers (TTS)',
    img: '/images/player_liam_thorne.jpg',
  },
  {
    id: 2,
    tabLabel: 'Lot #16 · K. Singh',
    lotNumber: 16,
    name: 'KABIR SINGH',
    role: 'TOP-ORDER BATTER',
    nation: 'INDIA · LHB',
    base: '₹1.50 Cr',
    bid: 11.5,
    teamCode: 'VGC',
    team: 'Vanguard Capitals (VGC)',
    img: '/images/player_kabir_singh.jpg',
  },
];

export const FRANCHISE_TEAMS = [
  {
    code: 'VGC',
    name: 'Vanguard Capitals',
    fullName: 'Vanguard Capitals (VGC)',
    purse: 74.5,
    players: 11,
    badgeClass: 'bg-secondary text-on-secondary',
    defaultWithdrawn: false,
    isYou: false,
  },
  {
    code: 'APX',
    name: 'Apex Royals (You)',
    fullName: 'Apex Royals (You)',
    purse: YOUR_STARTING_PURSE,
    players: 9,
    badgeClass: 'bg-primary-container text-on-primary-container',
    defaultWithdrawn: false,
    isYou: true,
  },
  {
    code: 'TTS',
    name: 'Titan Strikers',
    fullName: 'Titan Strikers (TTS)',
    purse: 68.0,
    players: 13,
    badgeClass: 'bg-surface-container-highest text-on-surface',
    defaultWithdrawn: false,
    isYou: false,
  },
  {
    code: 'NVK',
    name: 'Nova Knights',
    fullName: 'Nova Knights (NVK)',
    purse: 51.25,
    players: 15,
    badgeClass: 'bg-surface-container-highest text-on-surface-variant',
    defaultWithdrawn: true,
    isYou: false,
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    icon: 'meeting_room',
    title: 'CREATE YOUR ROOM',
    description:
      'Create a private 2–10 team room with a room code and approve every incoming join request.',
    tag: 'Room Code · Host Approval',
    gold: false,
  },
  {
    number: '02',
    icon: 'shield',
    title: 'BUILD YOUR FRANCHISE',
    description:
      'Pick your team name, abbreviation, and one of 10 unique colours claimed first come, first served.',
    tag: '10 Unique Colours · No Timer',
    gold: true,
  },
  {
    number: '03',
    icon: 'gavel',
    title: 'ENTER THE AUCTION',
    description:
      'Bid in real time across 6 randomized categories using a balanced pool sized to 20 × teams + 40.',
    tag: '₹120 Cr · 15–20 Squad · Max 8 OS',
    gold: false,
  },
  {
    number: '04',
    icon: 'emoji_events',
    title: 'SELECT YOUR PLAYING XI',
    description:
      'Lock 11 players (max 4 overseas, C, VC & WK) within 10 minutes for tie-free AI ranking out of 100.',
    tag: '10-Min Lock · AI Ranked /100',
    gold: true,
  },
];

export const FEATURES = [
  {
    icon: 'sync_alt',
    title: 'Real-Time Multiplayer Auctions',
    description:
      'Server-authoritative Socket.IO rooms where every bid, sale, and timer syncs live for all owners.',
    gold: false,
  },
  {
    icon: 'timer',
    title: 'Smart Live Bidding',
    description:
      '15s countdown resets, tiered ₹5L–₹50L increments, auto-withdraw for ineligible teams, and instant lot close.',
    gold: true,
  },
  {
    icon: 'lock',
    title: 'Private Rooms & Fair Controls',
    description:
      'Host approval to join, 30s majority vote to close live rooms, and auto or voted host transfers.',
    gold: false,
  },
  {
    icon: 'palette',
    title: 'Build Your Own Franchise',
    description:
      'Set your team name, tag, and one of 10 exclusive colours with no lobby countdown pressure.',
    gold: true,
  },
  {
    icon: 'account_balance_wallet',
    title: '₹120 Crore Virtual Purse',
    description:
      'Balance marquee stars with depth under 15–20 squad limits, max 8 overseas, and auto-skipped unaffordable lots.',
    gold: true,
  },
  {
    icon: 'groups',
    title: '240-Player Balanced Pool',
    description:
      '140 Indian & 100 Overseas players across 6 categories, dynamically scaled to 20 × teams + 40 per auction.',
    gold: false,
  },
  {
    icon: 'tactic',
    title: 'Pool Preview & Squad Drawer',
    description:
      '5s randomized category previews, live total/remaining pool counts, and personal squad tracking while bidding.',
    gold: false,
  },
  {
    icon: 'auto_awesome',
    title: 'AI-Powered Playing XI Ranking',
    description:
      'Scores your locked XI at prime T20 ability across 5 pillars (out of 100, zero ties) ignoring purse and prices.',
    gold: true,
  },
];

export const AI_METRICS = [
  {
    label: 'Batting & Order',
    score: '28.0 / 30',
    widthClass: 'w-[93%]',
    textClass: 'text-primary',
    barClass: 'bg-primary-container',
  },
  {
    label: 'Bowling',
    score: '23.2 / 25',
    widthClass: 'w-[93%]',
    textClass: 'text-secondary',
    barClass: 'bg-secondary',
  },
  {
    label: 'Balance',
    score: '23.8 / 25',
    widthClass: 'w-[95%]',
    textClass: 'text-success',
    barClass: 'bg-success',
  },
  {
    label: 'Captaincy & Keeping (C & WK)',
    score: '9.4 / 10',
    widthClass: 'w-[94%]',
    textClass: 'text-primary',
    barClass: 'bg-primary-container',
  },
  {
    label: 'Title Ceiling',
    score: '9.8 / 10',
    widthClass: 'w-[98%]',
    textClass: 'text-secondary',
    barClass: 'bg-secondary',
  },
];

export const COMPETITIVE_PILLARS = [
  {
    icon: 'trending_up',
    title: 'Outbid Competitors',
    description: 'Drive up rival prices or land undervalued match-winners across 6 categories.',
    iconClass: 'text-primary',
  },
  {
    icon: 'star',
    title: 'Secure Key Players',
    description: 'Anchor your XI around marquee batters, pace, all-rounders, and a true wicketkeeper.',
    iconClass: 'text-secondary',
  },
  {
    icon: 'savings',
    title: 'Manage Your Purse',
    description: 'Stay eligible past ₹10 Cr+ bidding wars and still finish with 15–20 players.',
    iconClass: 'text-primary',
  },
  {
    icon: 'balance',
    title: 'Lock Your Best Order',
    description: 'Arrange batting slots 1–11 carefully—misplaced roles lose points in AI evaluation.',
    iconClass: 'text-secondary',
  },
];

export const HOME_FAQS = [
  {
    q: 'What is Auction Arena XI (Auction Arena 11)?',
    a: 'Auction Arena XI (also searched as Auction Arena 11 or AA11) is a free online multiplayer cricket auction game where 2 to 10 friends build custom franchises in private rooms, bid in real time with a ₹120 Cr virtual purse, and compete for the strongest Playing XI.',
  },
  {
    q: 'Is Auction Arena XI free to play? Is there any real-money betting?',
    a: 'Yes, Auction Arena XI is 100% free to play for entertainment and cricket strategy. There are no entry fees, deposits, cash prizes, or real-money betting of any kind.',
  },
  {
    q: 'How do I play an online mock cricket auction with friends?',
    a: 'Create a free account, create a private room on your dashboard with your franchise name, tag, and colour, and share the room code with 1 to 9 friends. Approve their join requests and start the live auction once everyone is ready.',
  },
  {
    q: 'How many players and squad rules are used in each auction?',
    a: 'Auctions draw from a curated 240-player pool across 6 categories (Marquee, Batters, All-rounders, Wicketkeepers, Fast Bowlers, Spinners) sized dynamically to 20 × teams + 40. Every owner builds a 15–20 player squad (max 8 overseas) within ₹120 Cr.',
  },
  {
    q: 'How is the winner decided after the auction?',
    a: 'Qualified teams (15+ players) lock an ordered 11-player Playing XI (max 4 overseas, distinct C & VC, and a true wicketkeeper) within 10 minutes. AI evaluation ranks every team out of 100 with zero ties across Batting & Order (30), Bowling (25), Balance (25), C & WK (10), and Title Ceiling (10).',
  },
];
