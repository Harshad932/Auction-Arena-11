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

export const FOOTER_INFO_ITEMS = {
  contact: {
    title: 'Contact',
    body: 'Contact channels for Auction Arena XI will be available when the full platform launches. In the meantime, try the interactive auction preview right on the homepage.',
  },
  privacy: {
    title: 'Privacy Policy',
    body: 'Our Privacy Policy is being finalized for V1 launch. Auction Arena XI will store only required account and room data and will delete temporary room auction records after completion.',
  },
  terms: {
    title: 'Terms and Conditions',
    body: 'Our Terms and Conditions are being finalized for V1 launch. Auction Arena XI is a free strategy game for entertainment only and does not involve real-money betting.',
  },
};

export const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    icon: 'meeting_room',
    title: 'CREATE YOUR ROOM',
    description: 'Create a private auction room and invite your friends.',
    tag: 'Instant Invite Code',
    gold: false,
  },
  {
    number: '02',
    icon: 'shield',
    title: 'BUILD YOUR FRANCHISE',
    description: 'Choose your team name, abbreviation and colour.',
    tag: 'Custom Identity & Crest',
    gold: true,
  },
  {
    number: '03',
    icon: 'gavel',
    title: 'ENTER THE AUCTION',
    description:
      'Compete with other franchises in real-time bidding and build your squad within your virtual purse.',
    tag: '₹120 Cr Purse Cap',
    gold: false,
  },
  {
    number: '04',
    icon: 'emoji_events',
    title: 'SELECT YOUR PLAYING XI',
    description:
      'Choose your strongest eleven and let the AI-powered evaluation determine the winner.',
    tag: 'AI Tactical Scoring',
    gold: true,
  },
];

export const FEATURES = [
  {
    icon: 'sync_alt',
    title: 'Real-Time Multiplayer Auctions',
    description:
      'Low-latency live rooms where every bid updates simultaneously for all franchise owners.',
    gold: false,
  },
  {
    icon: 'timer',
    title: 'Live Bidding Experience',
    description:
      'Dynamic countdowns, instant bid increments, and tactical withdrawal controls under pressure.',
    gold: true,
  },
  {
    icon: 'lock',
    title: 'Private Auction Rooms',
    description:
      'Host invite-only leagues with custom room rules, timers, and friend-group rivalries.',
    gold: false,
  },
  {
    icon: 'palette',
    title: 'Build Your Own Franchise',
    description:
      'Define your team name, three-letter tag, and signature colours before entering the floor.',
    gold: true,
  },
  {
    icon: 'account_balance_wallet',
    title: '₹120 Crore Virtual Purse',
    description:
      'Balance marquee splurges against squad depth with strict purse and overseas slot limits.',
    gold: true,
  },
  {
    icon: 'groups',
    title: '~400 Player Pool',
    description:
      'Draft across batters, pacers, spinners, wicketkeepers, and versatile all-rounders.',
    gold: false,
  },
  {
    icon: 'tactic',
    title: 'Squad Strategy & Management',
    description:
      'Track role balance, overseas quotas, and backup depth in real time while bidding.',
    gold: false,
  },
  {
    icon: 'auto_awesome',
    title: 'AI-Powered Playing XI Evaluation',
    description:
      'Objective post-auction analysis scores batting firepower, bowling balance, and depth to crown the winner.',
    gold: true,
  },
];

export const AI_METRICS = [
  {
    label: 'Batting Powerplay & Death',
    score: '95 / 100',
    widthClass: 'w-[95%]',
    textClass: 'text-primary',
    barClass: 'bg-primary-container',
  },
  {
    label: 'Bowling Variety & Economy',
    score: '91 / 100',
    widthClass: 'w-[91%]',
    textClass: 'text-secondary',
    barClass: 'bg-secondary',
  },
  {
    label: 'Purse Efficiency',
    score: '96 / 100',
    widthClass: 'w-[96%]',
    textClass: 'text-success',
    barClass: 'bg-success',
  },
];

export const COMPETITIVE_PILLARS = [
  {
    icon: 'trending_up',
    title: 'Outbid Competitors',
    description: 'Drive up rival prices or snap up undervalued match-winners.',
    iconClass: 'text-primary',
  },
  {
    icon: 'star',
    title: 'Secure Key Players',
    description: 'Anchor your franchise around marquee batters and death bowlers.',
    iconClass: 'text-secondary',
  },
  {
    icon: 'savings',
    title: 'Manage Your Purse',
    description: 'Keep enough reserve for late-round all-rounders and finishers.',
    iconClass: 'text-primary',
  },
  {
    icon: 'balance',
    title: 'Build Squad Balance',
    description: 'Cover spin, pace, wicketkeeping, and overseas combinations.',
    iconClass: 'text-secondary',
  },
];
