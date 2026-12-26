const FLAG_SVGS = {
  IN: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="24" height="5.34" y="0" fill="#FF9933" />
      <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
      <rect width="24" height="5.34" y="10.66" fill="#138808" />
      <circle cx="12" cy="8" r="2.1" fill="none" stroke="#000080" strokeWidth="0.65" />
      <circle cx="12" cy="8" r="0.5" fill="#000080" />
    </svg>
  ),
  AU: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="24" height="16" fill="#012169" />
      <path d="M0 0h11v8H0z" fill="#012169" />
      <path d="M0 0l11 8M11 0L0 8" stroke="#FFFFFF" strokeWidth="1.5" />
      <path d="M0 0l11 8M11 0L0 8" stroke="#C8102E" strokeWidth="0.8" />
      <path d="M5.5 0v8M0 4h11" stroke="#FFFFFF" strokeWidth="2.4" />
      <path d="M5.5 0v8M0 4h11" stroke="#C8102E" strokeWidth="1.3" />
      <circle cx="5.5" cy="12" r="1.4" fill="#FFFFFF" />
      <circle cx="17.5" cy="4.2" r="0.8" fill="#FFFFFF" />
      <circle cx="20.5" cy="7.2" r="0.8" fill="#FFFFFF" />
      <circle cx="15.5" cy="8.2" r="0.8" fill="#FFFFFF" />
      <circle cx="18" cy="12.2" r="0.95" fill="#FFFFFF" />
    </svg>
  ),
  'GB-ENG': () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="24" height="16" fill="#FFFFFF" />
      <path d="M12 0v16M0 8h24" stroke="#CE1124" strokeWidth="3.2" />
    </svg>
  ),
  ZA: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="24" height="8" y="0" fill="#DE3831" />
      <rect width="24" height="8" y="8" fill="#002395" />
      <path d="M0 0l11 8L0 16h3.4l8.8-6.4H24V6.4H12.2L3.4 0z" fill="#FFFFFF" />
      <path d="M0 0l10.2 8L0 16h1.9l9-7.1H24V7.1H10.9L1.9 0z" fill="#007A4D" />
      <path d="M0 2.5L6.8 8 0 13.5v-1.8L4.6 8 0 4.3z" fill="#FFB612" />
      <path d="M0 3.7L5.3 8 0 12.3z" fill="#000000" />
    </svg>
  ),
  NZ: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="24" height="16" fill="#00247D" />
      <path d="M0 0l11 8M11 0L0 8" stroke="#FFFFFF" strokeWidth="1.5" />
      <path d="M0 0l11 8M11 0L0 8" stroke="#CC142B" strokeWidth="0.8" />
      <path d="M5.5 0v8M0 4h11" stroke="#FFFFFF" strokeWidth="2.4" />
      <path d="M5.5 0v8M0 4h11" stroke="#CC142B" strokeWidth="1.3" />
      <circle cx="18" cy="3.8" r="1.0" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.45" />
      <circle cx="20.6" cy="7.2" r="0.9" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.45" />
      <circle cx="15.8" cy="7.8" r="0.9" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.45" />
      <circle cx="18" cy="12.2" r="1.1" fill="#CC142B" stroke="#FFFFFF" strokeWidth="0.45" />
    </svg>
  ),
  AF: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="8" height="16" x="0" fill="#000000" />
      <rect width="8" height="16" x="8" fill="#BF0000" />
      <rect width="8" height="16" x="16" fill="#009900" />
      <circle cx="12" cy="8" r="2.6" fill="none" stroke="#FFFFFF" strokeWidth="0.8" />
    </svg>
  ),
  WI: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="24" height="16" fill="#7B0041" />
      <ellipse cx="12" cy="11.5" rx="6.5" ry="2.2" fill="#008751" />
      <circle cx="12" cy="5.5" r="2.3" fill="#FFD100" />
      <path d="M12 7.2v4.6M10.5 6.8l-2 2.2M13.5 6.8l2 2.2" stroke="#FFD100" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  ),
  LK: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="24" height="16" fill="#FFBE29" />
      <rect width="3.5" height="13" x="1.5" y="1.5" fill="#00534E" />
      <rect width="3.5" height="13" x="5" y="1.5" fill="#EB7400" />
      <rect width="12.5" height="13" x="10" y="1.5" fill="#8D153A" />
      <circle cx="16.2" cy="8" r="3" fill="#FFBE29" />
    </svg>
  ),
  PK: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="6" height="16" x="0" fill="#FFFFFF" />
      <rect width="18" height="16" x="6" fill="#01411C" />
      <circle cx="15" cy="8" r="3.6" fill="#FFFFFF" />
      <circle cx="16.2" cy="7.4" r="3.1" fill="#01411C" />
    </svg>
  ),
  BD: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="24" height="16" fill="#006A4E" />
      <circle cx="10.5" cy="8" r="4.2" fill="#F42A41" />
    </svg>
  ),
  IE: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="8" height="16" x="0" fill="#169B62" />
      <rect width="8" height="16" x="8" fill="#FFFFFF" />
      <rect width="8" height="16" x="16" fill="#FF883E" />
    </svg>
  ),
  ZW: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="24" height="2.3" y="0" fill="#006400" />
      <rect width="24" height="2.3" y="2.3" fill="#FFD200" />
      <rect width="24" height="2.3" y="4.6" fill="#D40000" />
      <rect width="24" height="2.2" y="6.9" fill="#000000" />
      <rect width="24" height="2.3" y="9.1" fill="#D40000" />
      <rect width="24" height="2.3" y="11.4" fill="#FFD200" />
      <rect width="24" height="2.3" y="13.7" fill="#006400" />
      <path d="M0 0l9 8-9 8z" fill="#FFFFFF" stroke="#000000" strokeWidth="0.9" />
    </svg>
  ),
  NL: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="24" height="5.34" y="0" fill="#AE1C28" />
      <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
      <rect width="24" height="5.34" y="10.66" fill="#21468B" />
    </svg>
  ),
  'GB-SCT': () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="24" height="16" fill="#005EB8" />
      <path d="M0 0l24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="2.8" />
    </svg>
  ),
  US: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="24" height="16" fill="#FFFFFF" />
      <path d="M0 1.2h24M0 3.7h24M0 6.2h24M0 8.7h24M0 11.2h24M0 13.7h24" stroke="#B22234" strokeWidth="1.3" />
      <rect width="10" height="8.5" fill="#3C3B6E" />
    </svg>
  ),
  NP: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="24" height="16" fill="#0E1B31" />
      <path d="M6 1l10 6.5H9.5L16.5 15H6z" fill="#DC143C" stroke="#003893" strokeWidth="1" />
    </svg>
  ),
  AE: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <rect width="6" height="16" x="0" fill="#FF0000" />
      <rect width="18" height="5.34" x="6" y="0" fill="#00732F" />
      <rect width="18" height="5.34" x="6" y="5.33" fill="#FFFFFF" />
      <rect width="18" height="5.34" x="6" y="10.66" fill="#000000" />
    </svg>
  ),
  NA: () => (
    <svg viewBox="0 0 24 16" className="flag-svg" aria-hidden="true">
      <path d="M0 0h24L0 16z" fill="#003580" />
      <path d="M24 16H0L24 0z" fill="#009543" />
      <path d="M0 16L24 0" stroke="#FFFFFF" strokeWidth="4.4" />
      <path d="M0 16L24 0" stroke="#D21034" strokeWidth="2.6" />
    </svg>
  ),
};

export function normalizeFlagCode(flagCode, nationality) {
  if (flagCode && Object.hasOwn(FLAG_SVGS, flagCode)) return flagCode;
  const n = String(nationality || '').trim().toLowerCase();
  const byName = {
    india: 'IN',
    indian: 'IN',
    australia: 'AU',
    england: 'GB-ENG',
    'south africa': 'ZA',
    'new zealand': 'NZ',
    afghanistan: 'AF',
    'west indies': 'WI',
    'sri lanka': 'LK',
    pakistan: 'PK',
    bangladesh: 'BD',
    ireland: 'IE',
    zimbabwe: 'ZW',
    netherlands: 'NL',
    scotland: 'GB-SCT',
    usa: 'US',
    'united states': 'US',
    nepal: 'NP',
    uae: 'AE',
    namibia: 'NA',
  };
  return Object.hasOwn(byName, n) ? byName[n] : 'INTL';
}

export default function CountryFlag({ flagCode, nationality }) {
  const code = normalizeFlagCode(flagCode, nationality);
  const Renderer = Object.hasOwn(FLAG_SVGS, code) ? FLAG_SVGS[code] : null;
  if (!Renderer) {
    return (
      <span className="flag-svg flag-fallback" aria-label={nationality || 'International'}>
        {(nationality || 'XX').slice(0, 2).toUpperCase()}
      </span>
    );
  }
  return <Renderer />;
}
