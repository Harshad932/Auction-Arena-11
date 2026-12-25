import { useEffect } from 'react';
import { formatMoneyCr, Portrait } from '../../auction/components/AuctionVisuals';
import CountryFlag from '../../auction/components/CountryFlag';
import '../../auction/liveAuction.css';

export default function PlayerCardModal({ player, badge, onClose }) {
  useEffect(() => {
    if (!player) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, player]);

  if (!player) return null;

  const facts = [
    ['Age', player.age !== null && player.age !== undefined ? `${player.age} yrs` : null],
    ['Nationality', player.nationality],
    ['Player type', player.playerType || (player.isIndian ? 'Indian' : 'Overseas')],
    ['Primary role', player.primaryRoleLabel],
    ['Secondary role', player.secondaryRoleLabel],
    ['Batting style', player.battingStyleLabel],
    ['Bowling style', player.bowlingStyleLabel],
    ['Status', player.statusLabel || 'Capped'],
  ].filter(([, v]) => Boolean(v));

  return (
    <div
      className="aa-live-auction fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#020812]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={player.fullName}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-[min(360px,92vw)] aspect-[3/4]">
        <div className="pc">
          <Portrait player={player} className="pc-photo" />
          <div className="pc-tab">
            <strong className="font-display">{badge || player.categoryLabel || 'Squad'}</strong>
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
              {facts.map(([name, value]) => (
                <div key={name}>
                  <small>{name}</small>
                  <b>{value}</b>
                </div>
              ))}
            </div>
            <div className="pc-base">
              {'Bought for: '}
              <b className="font-display">{`${formatMoneyCr(player.purchasePriceCrores)} CR`}</b>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close player card"
          className="absolute -top-3 -right-3 z-10 w-10 h-10 rounded-full bg-[#2c1119] border border-[#b6303c] text-[#ff5a63] hover:bg-[#5a1420] hover:text-white font-bold flex items-center justify-center shadow-lg transition-colors"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
