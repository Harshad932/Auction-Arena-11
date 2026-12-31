import { useEffect } from 'react';
import { formatMoneyCr, Portrait } from './AuctionVisuals';
import CountryFlag from './CountryFlag';

function PoolPlayerCard({ item, close }) {
  const player = item.player;
  const facts = [
    ['Age', player.age !== null && player.age !== undefined ? `${player.age} yrs` : null],
    ['Nationality', player.nationality],
    ['Player type', player.playerType || (player.isIndian ? 'Indian' : 'Overseas')],
    ['Primary role', player.primaryRoleLabel],
    ['Secondary role', player.secondaryRoleLabel],
    ['Batting style', player.battingStyleLabel],
    ['Bowling style', player.bowlingStyleLabel],
    ['Status', player.statusLabel || 'Capped'],
  ];

  return (
    <div
      className="sq-pop"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="sq-popcard" role="dialog" aria-label={player.fullName}>
        <div className="pc">
          <Portrait player={player} className="pc-photo" />
          <div className="pc-info">
            <h2 className="font-display">{player.fullName}</h2>
            <p>
              {player.nationality}
              <CountryFlag flagCode={player.flagCode} nationality={player.nationality} />
            </p>
            <div className="pc-grid">
              {facts
                .filter(([, v]) => Boolean(v))
                .map(([name, value]) => (
                  <div key={name}>
                    <small>{name}</small>
                    <b>{value}</b>
                  </div>
                ))}
            </div>
            {item.isSold ? (
              <div className="pc-base cp-sold-banner">
                <b className="font-display">SOLD</b>
              </div>
            ) : item.status === 'UNSOLD' ? (
              <div className="pc-base cp-unsold-banner">
                UNSOLD •{' '}
                <b className="font-display">{`BASE ${formatMoneyCr(player.basePriceCrores ?? 0)} CR`}</b>
              </div>
            ) : (
              <div className="pc-base">
                {'Base price: '}
                <b className="font-display">{`${formatMoneyCr(player.basePriceCrores ?? 0)} CR`}</b>
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          className="sq-close"
          onClick={close}
          aria-label="Close player card"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

export default function CategoryPoolDrawer({
  currentCategoryKey,
  categoryLabel,
  categoryCounts = [],
  pool = [],
  pickedLotId,
  onPick,
  onClose,
}) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (pickedLotId) {
        onPick(null);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onPick, pickedLotId]);

  const selected = pool.find((item) => item.lotId === pickedLotId) || null;
  const totalInAuction = categoryCounts.reduce((sum, c) => sum + (Number(c.total) || 0), 0);
  const remainingInAuction = categoryCounts.reduce((sum, c) => sum + (Number(c.pending) || 0), 0);

  return (
    <>
      <aside className="sq cp-drawer" aria-label={`${categoryLabel || 'Category'} pool`}>
        <header className="sq-head">
          <span className="sq-crest cp-crest font-display">☰</span>
          <div>
            <h2 className="font-display">{`${categoryLabel || 'Category'} Pool`}</h2>
            <small>{`${pool.length} players in category`}</small>
          </div>
          <button
            type="button"
            className="sq-close"
            onClick={onClose}
            aria-label="Close category pool"
          >
            ✕
          </button>
        </header>

        {categoryCounts.length > 0 ? (
          <section className="cp-summary" aria-label="Auction pool totals">
            <div className="cp-summary-totals">
              <div className="cp-kpi">
                <small>Total Players</small>
                <b className="font-display">{totalInAuction}</b>
              </div>
              <div className="cp-kpi is-remaining">
                <small>Remaining</small>
                <b className="font-display">{remainingInAuction}</b>
              </div>
            </div>
            <div className="cp-cat-grid">
              {categoryCounts.map((cat) => (
                <div
                  key={cat.key}
                  className={`cp-cat-pill ${cat.key === currentCategoryKey ? 'is-current' : ''}`}
                >
                  <span>{cat.label}</span>
                  <b className="font-display">{cat.total}</b>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <p className="cp-drawer-note">
          Current category names (randomized) • Tap any player for card
        </p>

        <div className="sq-list cp-list">
          {pool.map((item) => {
            const p = item.player;
            const statusClass = item.isSold
              ? 'is-sold'
              : item.status === 'UNSOLD'
                ? 'is-unsold'
                : item.status === 'SKIPPED'
                  ? 'is-skipped'
                  : '';
            return (
              <button
                key={item.lotId}
                type="button"
                className={`cp-row ${statusClass}`}
                onClick={() => onPick(item.lotId)}
              >
                <span className="cp-row-name">{p?.fullName}</span>
                {item.isSold ? (
                  <span className="cp-badge sold">SOLD</span>
                ) : item.status === 'UNSOLD' ? (
                  <span className="cp-badge unsold">UNSOLD</span>
                ) : item.status === 'SKIPPED' ? (
                  <span className="cp-badge skipped">SKIPPED</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </aside>

      {selected ? (
        <PoolPlayerCard item={selected} close={() => onPick(null)} />
      ) : null}
    </>
  );
}
