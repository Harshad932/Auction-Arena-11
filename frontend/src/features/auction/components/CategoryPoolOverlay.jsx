export default function CategoryPoolOverlay({
  categoryLabel,
  pool = [],
  secondsLeft = 5,
}) {
  const safeSeconds = Math.max(0, Math.min(5, secondsLeft));
  const progressPct = (safeSeconds / 5) * 100;
  const count = pool.length;
  const densityClass =
    count > 60
      ? 'is-dense'
      : count > 36
        ? 'is-many'
        : count > 18
          ? 'is-medium'
          : 'is-few';

  return (
    <div
      className="cp-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${categoryLabel || 'Category'} player pool preview`}
    >
      <div className={`cp-stage ${densityClass}`}>
        <div className="cp-header">
          <span className="cp-eyebrow">Upcoming Category Pool</span>
          <h1 className="font-display cp-title">{`${categoryLabel || 'Marquee'} Pool`}</h1>
          <p className="cp-sub">
            {`${count} players • Players will be called in random order`}
          </p>
          <div className="cp-timer-wrap">
            <div className="cp-timer-track">
              <div className="cp-timer-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <span className="cp-timer-text font-display">
              {safeSeconds > 0 ? `Starting in ${safeSeconds}s` : 'Starting...'}
            </span>
          </div>
        </div>

        <ul className="cp-names-grid" aria-label="Player names">
          {pool.map((item) => (
            <li key={item.lotId} className="cp-name-pill">
              <span className="cp-name-text">{item.player?.fullName}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
