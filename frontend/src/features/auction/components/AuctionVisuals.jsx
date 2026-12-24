import { forwardRef, useState } from 'react';
import { details, getAge, money, profiles, users } from '../auctionData';

export function Portrait({ image, initials, name, className = '' }) {
  const [failedImage, setFailedImage] = useState(null);
  const showImage = image && failedImage !== image;

  if (!showImage) {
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
      src={`/images/arena/${image}.webp`}
      alt={name}
      onError={() => setFailedImage(image)}
      className={`object-cover ${className}`}
    />
  );
}

export function InfoList({ lot, className }) {
  return (
    <dl className={className}>
      {details(lot).map(([name, value], i) => (
        <div
          key={name}
          className={`info info-${name.toLowerCase().replace(' ', '-')}`}
          style={{ '--i': i }}
        >
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PlayerCard({ lot }) {
  const p = profiles[lot.image];
  const india = lot.country === 'India';
  const fact = (name, value) =>
    value ? (
      <div key={name}>
        <small>{`${name}:`}</small>
        <b>{value}</b>
      </div>
    ) : null;

  return (
    <div className="pc">
      <Portrait
        key={lot.image}
        image={lot.image}
        initials={lot.initials}
        name={`${lot.first} ${lot.last}`}
        className="pc-photo"
      />
      <div className="pc-tab">
        <strong className="font-display">Marquee</strong>
        <span>{`${india ? 'Indian' : 'Overseas'} • Capped`}</span>
      </div>
      <div className="pc-info">
        <h2 className="font-display">{`${lot.first} ${lot.last}`}</h2>
        <p>
          {lot.country}
          <i className={india ? 'flag in' : 'flag en'} aria-hidden="true" />
          {`• Age: ${getAge(p.born)}`}
        </p>
        <div className="pc-grid">
          {fact('Primary role', p.primary)}
          {fact('Secondary role', p.secondary)}
          {fact('Batting style', p.bat)}
          {fact('Bowling style', p.bowl)}
        </div>
        <div className="pc-base">
          {'Base price: '}
          <b className="font-display">{`${money(lot.base)} CR`}</b>
        </div>
      </div>
    </div>
  );
}

export const Entrance = forwardRef(function Entrance({ lot, cardRef }, ref) {
  return (
    <div
      ref={ref}
      className="intro"
      role="dialog"
      aria-label={`Introducing ${lot.first} ${lot.last}`}
    >
      <div className="intro-bg" />
      <div className="intro-stage">
        <div ref={cardRef} className="intro-card">
          <div className="intro-flip">
            <div className="intro-face intro-front">
              <PlayerCard lot={lot} />
            </div>
            <div className="intro-face intro-back font-display">XI</div>
          </div>
        </div>
        <InfoList lot={lot} className="intro-info" />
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

export function Reveal({ lot, bid, leader }) {
  return (
    <div className={`rv ${bid ? '' : 'unsold'}`} role="status">
      <div className="rv-card">
        <div className="pc">
          <Portrait
            image={lot.image}
            initials={lot.initials}
            name={`${lot.first} ${lot.last}`}
            className="rv-photo"
          />
        </div>
        <Stamp sold={Boolean(bid)} />
      </div>
      <div className="rv-card rv-second">
        {!bid ? (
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
              <h2 className="font-display">{`${lot.first} ${lot.last}`}</h2>
              <p>No franchise placed a bid</p>
              <div className="pc-base">
                {'Base price: '}
                <b className="font-display">{`${money(lot.base)} CR`}</b>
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
              style={{ '--team': leader?.color ?? '#ff5c7a' }}
            >
              <i className="font-display">{leader.id}</i>
              <small>Sold to</small>
              <h2 className="font-display">{leader.name}</h2>
              <small>{`@${users[leader.id]}`}</small>
              <div className="pc-base">
                {'Winning bid: '}
                <b className="font-display">{`${money(bid.value)} CR`}</b>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
