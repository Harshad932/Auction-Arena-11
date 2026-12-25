import { forwardRef, useEffect, useMemo, useState } from 'react';
import CountryFlag from './CountryFlag';

const ARENA_LOCAL_PHOTO_MAP = {
  'jasprit-bumrah': '/images/arena/bumrah.webp',
  'sam-curran': '/images/arena/curran.webp',
  'mohammed-shami': '/images/arena/shami.webp',
};

function getPhotoCandidates(player) {
  const candidates = [];
  const fullName = String(player?.fullName || '').trim().toLowerCase();
  const slug = fullName.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  if (ARENA_LOCAL_PHOTO_MAP[slug]) {
    candidates.push(ARENA_LOCAL_PHOTO_MAP[slug]);
  }
  if (player?.photographKey) {
    const key = String(player.photographKey).replace(/^\/+/, '');
    candidates.push(`/${key}`);
    candidates.push(`/images/${key}`);
    const base = key.split('/').pop()?.replace(/\.(webp|png|jpe?g)$/i, '');
    if (base && ARENA_LOCAL_PHOTO_MAP[base] && !candidates.includes(ARENA_LOCAL_PHOTO_MAP[base])) {
      candidates.unshift(ARENA_LOCAL_PHOTO_MAP[base]);
    }
  }
  return candidates;
}

export const formatMoneyCr = (val) => `₹${Number(val || 0).toFixed(2)}`;

export function Portrait({ player, className = '' }) {
  const candidates = useMemo(
    () => getPhotoCandidates(player),
    [player?.fullName, player?.photographKey]
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setAttempt(0);
  }, [candidates.join('|')]);

  const src = candidates[attempt];
  const name = player?.fullName || 'Player';
  const initials = player?.initials || 'PL';

  if (!src) {
    return (
      <div
        aria-label={name}
        className={`grid place-items-center bg-[radial-gradient(ellipse_at_center,#23528a,#101c32_70%)] font-display text-[3em] font-bold text-[#a8ccff] ${className}`}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      onError={() => setAttempt((prev) => prev + 1)}
      className={`object-cover ${className}`}
    />
  );
}

export function InfoList({ player, className }) {
  if (!player) return null;
  const rows = [
    ['Full name', player.fullName],
    ['Age', player.age !== null && player.age !== undefined ? `${player.age} years` : 'N/A'],
    ['Nationality', player.nationality],
    ['Player type', player.playerType || (player.isIndian ? 'Indian' : 'Overseas')],
    ['Primary role', player.primaryRoleLabel],
    ['Secondary role', player.secondaryRoleLabel],
    ['Batting style', player.battingStyleLabel],
    ['Bowling style', player.bowlingStyleLabel],
    ['Player status', player.statusLabel || 'Capped'],
    ['Auction category', player.categoryLabel],
    ['Base price', `${formatMoneyCr(player.basePriceCrores)} Cr`],
  ].filter(([, value]) => Boolean(value));

  return (
    <dl className={className}>
      {rows.map(([name, value], i) => (
        <div
          key={name}
          className={`info info-${name.toLowerCase().replace(' ', '-')}`}
          style={{ '--i': i }}
        >
          <dt>{name}</dt>
          <dd style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {name === 'Nationality' ? (
              <span style={{ display: 'inline-flex', width: '24px', height: '16px' }}>
                <CountryFlag flagCode={player.flagCode} nationality={player.nationality} />
              </span>
            ) : null}
            <span>{value}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function PlayerCard({ player }) {
  if (!player) return null;
  const fact = (name, value) =>
    value ? (
      <div key={name}>
        <small>{`${name}:`}</small>
        <b>{value}</b>
      </div>
    ) : null;

  return (
    <div className="pc">
      <Portrait player={player} className="pc-photo" />
      <div className="pc-tab">
        <strong className="font-display">{player.categoryLabel || 'Marquee'}</strong>
        <span>{`${player.playerType || (player.isIndian ? 'Indian' : 'Overseas')} • ${player.statusLabel || 'Capped'}`}</span>
      </div>
      <div className="pc-info">
        <h2 className="font-display">{player.fullName}</h2>
        <p>
          {player.nationality}
          <CountryFlag flagCode={player.flagCode} nationality={player.nationality} />
          {player.age !== null && player.age !== undefined ? `• Age: ${player.age}` : ''}
        </p>
        <div className="pc-grid">
          {fact('Primary role', player.primaryRoleLabel)}
          {fact('Secondary role', player.secondaryRoleLabel)}
          {fact('Batting style', player.battingStyleLabel)}
          {fact('Bowling style', player.bowlingStyleLabel)}
        </div>
        <div className="pc-base">
          {'Base price: '}
          <b className="font-display">{`${formatMoneyCr(player.basePriceCrores)} CR`}</b>
        </div>
      </div>
    </div>
  );
}

export const Entrance = forwardRef(function Entrance({ player, cardRef }, ref) {
  if (!player) return null;
  return (
    <div
      ref={ref}
      className="intro"
      role="dialog"
      aria-label={`Introducing ${player.fullName}`}
    >
      <div className="intro-bg" />
      <div className="intro-stage">
        <div ref={cardRef} className="intro-card">
          <div className="intro-flip">
            <div className="intro-face intro-front">
              <PlayerCard player={player} />
            </div>
            <div className="intro-face intro-back font-display">XI</div>
          </div>
        </div>
        <InfoList player={player} className="intro-info" />
      </div>
    </div>
  );
});

export function Gavel() {
  return (
    <div className="gavel" aria-hidden="true">
      <svg viewBox="0 0 200 200">
        <rect x="92" y="62" width="16" height="128" rx="8" fill="#8a5a2b" />
        <rect x="40" y="22" width="120" height="58" rx="12" fill="#b77b3c" />
        <path d="M62 22v58M138 22v58" stroke="#f7d58f" strokeWidth="10" />
      </svg>
    </div>
  );
}

export function Stamp({ sold }) {
  return (
    <div className={`stamp font-display ${sold ? '' : 'no'}`}>
      {sold ? 'Sold' : 'Unsold'}
    </div>
  );
}

export function Reveal({ lot }) {
  if (!lot?.player) return null;
  const sold = lot.status === 'SOLD' && Boolean(lot.winningFranchise);
  const winner = lot.winningFranchise;

  return (
    <div className={`rv ${sold ? '' : 'unsold'}`} role="status">
      <div className="rv-card">
        <div className="pc">
          <Portrait player={lot.player} className="rv-photo" />
        </div>
        <Stamp sold={sold} />
      </div>
      <div className="rv-card rv-second">
        {!sold ? (
          <div className="pc">
            <div className="pc-tab">
              <strong className="font-display">Unsold</strong>
              <span>No bids received</span>
            </div>
            <div className="miss">
              <svg
                viewBox="0 0 100 100"
                fill="none"
                stroke="currentColor"
                strokeWidth="7"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="50" cy="50" r="42" />
                <path d="M21 21l58 58" />
              </svg>
              <h2 className="font-display">{lot.player.fullName}</h2>
              <p>No franchise placed a bid</p>
              <div className="pc-base">
                {'Base price: '}
                <b className="font-display">{`${formatMoneyCr(lot.basePriceCrores)} CR`}</b>
              </div>
            </div>
          </div>
        ) : (
          <div className="pc">
            <div className="pc-tab">
              <strong className="font-display">Sold</strong>
              <span>Going • Going • Gone</span>
            </div>
            <div
              className="gone"
              style={{ '--team': winner?.teamColour ?? '#19d3f3' }}
            >
              <i className="font-display">{winner.abbreviation}</i>
              <small>Sold to</small>
              <h2 className="font-display">{winner.teamName}</h2>
              <small>{`@${winner.username}`}</small>
              <div className="pc-base">
                {'Winning bid: '}
                <b className="font-display">{`${formatMoneyCr(lot.winningPriceCrores)} CR`}</b>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
