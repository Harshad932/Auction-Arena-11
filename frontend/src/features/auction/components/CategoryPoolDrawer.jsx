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
                {`SOLD to ${item.winningTeamAbbr || 'TEAM'} • `}
                <b className="font-display">{`${formatMoneyCr(item.winningPriceCrores ?? 0)} CR`}</b>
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
  categoryLabel,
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

  const soldCount = pool.filter((item) => item.isSold).length;
  const selected = pool.find((item) => item.lotId === pickedLotId) || null;

  return (
    <>
      <aside className="sq cp-drawer" aria-label={`${categoryLabel || 'Category'} pool`}>
        <header className="sq-head">
          <span className="sq-crest cp-crest font-display">☰</span>
          <div>
            <h2 className="font-display">{`${categoryLabel || 'Category'} Pool`}</h2>
            <small>{`${pool.length} players • ${soldCount} sold`}</small>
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

        <p className="cp-drawer-note">
          Randomized order • Tap any player to view their card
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
                  <span
                    className="cp-badge sold"
                    style={
                      item.winningTeamColour
                        ? { borderColor: item.winningTeamColour }
                        : undefined
                    }
                  >
                    {`SOLD${item.winningTeamAbbr ? ` · ${item.winningTeamAbbr}` : ''}`}
                  </span>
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
