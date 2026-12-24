import {
  born,
  getAge,
  money,
  profiles,
  roles,
  sorters,
  teams,
} from '../auctionData';
import { Portrait } from './AuctionVisuals';

function PopCard({ player, close }) {
  const p = player.born ? player : profiles[player.image] ?? {};
  const india = player.country === 'India';
  const facts = [
    ['Age', p.born && getAge(p.born)],
    ['Nationality', player.country],
    ['Player type', india ? 'Indian' : 'Overseas'],
    ['Primary role', player.role],
    ['Secondary role', p.secondary],
    ['Batting style', p.bat],
    ['Bowling style', p.bowl],
    ['Status', 'Capped'],
  ];

  return (
    <div
      className="sq-pop"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="sq-popcard" role="dialog" aria-label={player.name}>
        <div className="pc">
          <Portrait
            key={player.name}
            image={player.image}
            initials={player.initials}
            name={player.name}
            className="pc-photo"
          />
          <div className="pc-info">
            <h2 className="font-display">{player.name}</h2>
            <div className="pc-grid">
              {facts
                .filter(([, v]) => v)
                .map(([name, value]) => (
                  <div key={name}>
                    <small>{name}</small>
                    <b>{value}</b>
                  </div>
                ))}
            </div>
            <div className="pc-base">
              {'Bought for: '}
              <b className="font-display">{`₹${player.price.toFixed(2)} CR`}</b>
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
  squad,
  purse,
  overseas,
  view,
  paused,
  seconds,
  lot,
  bid,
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
  const q = search.trim().toLowerCase();
  const { key, dir } = sort;
  const list = squad
    .filter(
      (x) =>
        (filter === 'All' || x.role.toLowerCase() === filter.toLowerCase()) &&
        `${x.name} ${x.country}`.toLowerCase().includes(q)
    )
    .sort((a, b) => sorters[key](a, b) * dir);

  const selected = squad.find((x) => x.name === picked);

  const sortBtn = (id, text) => (
    <button
      type="button"
      className={key === id ? 'on' : ''}
      aria-pressed={key === id}
      onClick={() =>
        setSort(
          key === id ? { key: id, dir: -dir } : { key: id, dir: id === 'cost' ? -1 : 1 }
        )
      }
    >
      {text}
      {key === id ? <i>{dir === 1 ? '↑' : '↓'}</i> : null}
    </button>
  );

  const figure = (name, value) => (
    <div>
      <b className="font-display">{value}</b>
      <small>{name}</small>
    </div>
  );

  return (
    <aside className="sq" aria-label="My squad">
      <header className="sq-head">
        <span className="sq-crest font-display">{teams[0].id}</span>
        <div>
          <h2 className="font-display">My Squad</h2>
          <small>{`${teams[0].name} • @${hostHandle}`}</small>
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
          {view === 'live'
            ? paused
              ? '❚❚ Paused'
              : `● Live ${seconds}s`
            : '● Next lot'}
        </span>
        {`${lot.last} • ${money(bid?.value ?? lot.base)} Cr`}
      </p>
      <div className="sq-figures">
        {figure('Purse left', `₹${purse.toFixed(2)}`)}
        {figure('Spent', `₹${(120 - purse).toFixed(2)}`)}
        {figure('Squad', `${squad.length}/20`)}
        {figure('Overseas', `${overseas}/8`)}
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
              {roles.map((r) => (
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
          list.map((x) => (
            <button
              key={x.name}
              type="button"
              className="sq-row"
              onClick={() => pick(x.name)}
            >
              <Portrait
                key={x.name}
                image={x.image}
                initials={x.initials}
                name={x.name}
                className="sq-face"
              />
              <span>
                <strong className="font-display">{x.name}</strong>
                <small>{`${x.role} • ${getAge(born(x))} yrs`}</small>
                <em className={x.country === 'India' ? '' : 'os'}>
                  {x.country === 'India' ? 'Indian' : 'Overseas'}
                </em>
              </span>
              <b className="font-display">
                {`₹${x.price.toFixed(2)}`}
                <small>Crore</small>
              </b>
            </button>
          ))
        ) : (
          <p>No players match your search.</p>
        )}
      </div>
      {selected ? <PopCard player={selected} close={() => pick(null)} /> : null}
    </aside>
  );
}
