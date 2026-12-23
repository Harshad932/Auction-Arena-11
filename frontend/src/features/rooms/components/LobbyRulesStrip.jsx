import { AUCTION_CATEGORIES, AUCTION_RULES } from '../roomConstants';

const RULE_TILES = [
  { icon: 'account_balance_wallet', label: 'Purse', value: AUCTION_RULES.initialPurseLabel, sub: 'Per team' },
  { icon: 'groups', label: 'Squad Size', value: AUCTION_RULES.squadRangeLabel, sub: AUCTION_RULES.playingXILabel },
  { icon: 'public', label: 'Overseas Cap', value: AUCTION_RULES.overseasCapLabel, sub: 'Per squad / XI' },
  { icon: 'database', label: 'Player Pool', value: AUCTION_RULES.playerPoolLabel, sub: AUCTION_RULES.poolSplitLabel },
  { icon: 'timer', label: 'Bid Timer', value: AUCTION_RULES.bidTimerLabel, sub: 'Per accepted bid' },
];

function LobbyRulesStrip() {
  return (
    <section
      aria-label="Match rules and category sequence"
      className="broadcast-card p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-headline text-[20px] text-[#F8FAFC]">Match Rules</h2>
        <p className="text-[13px] text-[#94A3B8]">
          {AUCTION_RULES.capacityMin}–{AUCTION_RULES.capacityMax} Teams • Private Only • No Spectators • No Late Joins
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {RULE_TILES.map((tile) => (
          <div key={tile.label} className="broadcast-card-inner p-3.5 space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#94A3B8]">
              <span className="material-symbols-outlined text-[16px] text-[#38BDF8]" aria-hidden="true">
                {tile.icon}
              </span>
              {tile.label}
            </span>
            <p className="font-headline text-[19px] text-[#F8FAFC] tabular-nums leading-tight">
              {tile.value}
            </p>
            <p className="text-[12px] text-[#94A3B8]">{tile.sub}</p>
          </div>
        ))}
      </div>

      <div className="pt-4 border-t border-slate-400/15 flex flex-col md:flex-row md:items-center gap-3">
        <span className="text-[12px] font-semibold uppercase tracking-wider text-[#94A3B8] shrink-0">
          Category Order
        </span>
        <ol className="flex flex-wrap items-center gap-2" aria-label="Auction presentation categories">
          {AUCTION_CATEGORIES.map((category, idx) => (
            <li key={category} className="inline-flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-[#182235] border border-slate-600/45 text-[13px] font-medium text-[#E2E8F0]">
                {category}
              </span>
              {idx < AUCTION_CATEGORIES.length - 1 && (
                <span className="material-symbols-outlined text-[14px] text-slate-500" aria-hidden="true">
                  arrow_forward
                </span>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export default LobbyRulesStrip;
