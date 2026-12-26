import { useMemo } from 'react';
import { formatMoneyCr, Portrait } from './AuctionVisuals';
import CountryFlag from './CountryFlag';

const SQUAD_ROLES = [
  'All',
  'Batter',
  'All-rounder',
  'Wicketkeeper',
  'Fast Bowler',
  'Spinner',
];

function PopCard({ entry, close }) {
  const player = entry.player;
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
            <div className="pc-base">
              {'Bought for: '}
              <b className="font-display">{`${formatMoneyCr(entry.purchasePriceCrores)} CR`}</b>
            </div>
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

export default function SquadDrawer({
  myFranchise,
  squad,
  session,
  currentLot,
  seconds,
  ownerHandle,
  hostHandle,
  search,
  setSearch,
  filter,
  setFilter,
  sort,
  setSort,
  menu,
  setMenu,
  picked,
  pick,
  closeSquad,
}) {
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    const { key, dir } = sort;
    return [...(squad || [])]
      .filter((entry) => {
        const p = entry.player;
        const roleMatch =
          filter === 'All' ||
          String(p.primaryRoleLabel || '').toLowerCase() === filter.toLowerCase();
        const searchMatch =
          !q || `${p.fullName} ${p.nationality}`.toLowerCase().includes(q);
        return roleMatch && searchMatch;
      })
      .sort((a, b) => {
        if (key === 'name') return a.player.fullName.localeCompare(b.player.fullName) * dir;
        if (key === 'age') {
          const dobA = String(a.player.dateOfBirth || '');
          const dobB = String(b.player.dateOfBirth || '');
          if (dobA === dobB) return 0;
          return (dobA < dobB ? 1 : -1) * dir;
        }
        return (a.purchasePriceCrores - b.purchasePriceCrores) * dir;
      });
  }, [filter, search, sort, squad]);

  const selected = (squad || []).find((x) => x.id === picked);

  const sortBtn = (id, text) => (
    <button
      type="button"
      className={sort.key === id ? 'on' : ''}
      aria-pressed={sort.key === id}
      onClick={() =>
        setSort(
          sort.key === id
            ? { key: id, dir: -sort.dir }
            : { key: id, dir: id === 'cost' ? -1 : 1 }
        )
      }
    >
      {text}
      {sort.key === id ? <i>{sort.dir === 1 ? '↑' : '↓'}</i> : null}
    </button>
  );

  const figure = (name, value) => (
    <div>
      <b className="font-display">{value}</b>
      <small>{name}</small>
    </div>
  );

  const livePrice = session?.currentBidCrores ?? currentLot?.basePriceCrores ?? 0;

  return (
    <aside className="sq" aria-label="My squad">
      <header className="sq-head">
        <span
          className="sq-crest font-display"
          style={
            myFranchise?.teamColour
              ? { background: myFranchise.teamColour, color: '#04101c' }
              : undefined
          }
        >
          {myFranchise?.abbreviation || 'XI'}
        </span>
        <div>
          <h2 className="font-display">My Squad</h2>
          <small>{`${myFranchise?.teamName || 'My Franchise'} • @${ownerHandle || myFranchise?.username || hostHandle}`}</small>
        </div>
        <button
          type="button"
          className="sq-close"
          onClick={closeSquad}
          aria-label="Close my squad"
        >
          ✕
        </button>
      </header>
      <p className="sq-live" role="status">
        <span>
          {session?.phase === 'BIDDING'
            ? session.isPaused
              ? '❚❚ Paused'
              : `● Live ${seconds}s`
            : session?.phase === 'COMPLETED'
              ? '✓ Completed'
              : '● Next lot'}
        </span>
        {currentLot?.player
          ? `${currentLot.player.lastName || currentLot.player.fullName} • ${formatMoneyCr(livePrice)} Cr`
          : session?.currentCategoryLabel || ''}
      </p>
      <div className="sq-figures">
        {figure('Purse left', formatMoneyCr(myFranchise?.remainingPurseCrores ?? 120))}
        {figure('Spent', formatMoneyCr(myFranchise?.spentCrores ?? 0))}
        {figure('Squad', `${myFranchise?.squadCount ?? 0}/20`)}
        {figure('Overseas', `${myFranchise?.overseasCount ?? 0}/8`)}
      </div>
      <div className="sq-tools">
        <label className="sq-search">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            placeholder="Search player"
            aria-label="Search squad"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="sq-drop">
          <button
            type="button"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {filter === 'All' ? 'All roles' : filter}
            <i>▾</i>
          </button>
          {menu ? (
            <ul>
              {SQUAD_ROLES.map((r) => (
                <li key={r}>
                  <button
                    type="button"
                    className={r === filter ? 'on' : ''}
                    onClick={() => {
                      setFilter(r);
                      setMenu(false);
                    }}
                  >
                    {r === 'All' ? 'All roles' : r}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
      <div className="sq-sort">
        <small>Sort</small>
        {sortBtn('cost', 'Cost')}
        {sortBtn('name', 'Name')}
        {sortBtn('age', 'Age')}
      </div>
      <div className="sq-list">
        {list.length ? (
          list.map((entry) => {
            const p = entry.player;
            return (
              <button
                key={entry.id}
                type="button"
                className="sq-row"
                onClick={() => pick(entry.id)}
              >
                <Portrait player={p} className="sq-face" />
                <span>
                  <strong className="font-display">{p.fullName}</strong>
                  <small>{`${p.primaryRoleLabel} • ${p.age ?? '-'} yrs`}</small>
                  <em className={p.isIndian ? '' : 'os'}>
                    {p.playerType || (p.isIndian ? 'Indian' : 'Overseas')}
                  </em>
                </span>
                <b className="font-display">
                  {formatMoneyCr(entry.purchasePriceCrores)}
                  <small>Crore</small>
                </b>
              </button>
            );
          })
        ) : (
          <p>{squad?.length ? 'No players match your search.' : 'No players bought yet.'}</p>
        )}
      </div>
      {selected ? <PopCard entry={selected} close={() => pick(null)} /> : null}
    </aside>
  );
}
