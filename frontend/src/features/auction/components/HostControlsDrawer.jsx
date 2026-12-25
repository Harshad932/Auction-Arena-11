import { categories, extraTeams, teams, users } from '../auctionData';

export default function HostControlsDrawer({
  roomLabel,
  hostHandle,
  paused,
  view,
  seconds,
  cat,
  done,
  ready,
  removed,
  bid,
  togglePause,
  askHost,
  closeHost,
}) {
  const all = [...teams, ...extraTeams].filter((t) => !removed.includes(t.id));
  const isDone = (t) => (t.id === 'MUM' ? done : Boolean(ready[t.id]));
  const count = all.filter(isDone).length;
  const everyone = all.length > 0 && count === all.length;

  return (
    <aside className="sq hp" aria-label="Host controls">
      <header className="sq-head">
        <span className="sq-crest font-display">★</span>
        <div>
          <h2 className="font-display">Host Controls</h2>
          <small>{`@${hostHandle} • Room #${roomLabel}`}</small>
        </div>
        <button
          type="button"
          className="sq-close"
          onClick={closeHost}
          aria-label="Close host controls"
        >
          ✕
        </button>
      </header>
      <p className="sq-live" role="status">
        <span>
          {paused
            ? '❚❚ Paused'
            : view === 'live'
              ? `● Live ${seconds}s`
              : '● Between lots'}
        </span>
        {`${categories[cat] ?? 'All done'} category`}
      </p>
      <div className="hp-switch">
        <button
          type="button"
          className="stop"
          onClick={togglePause}
          disabled={paused || view !== 'live'}
        >
          ❚❚ Pause
        </button>
        <button
          type="button"
          className="go"
          onClick={togglePause}
          disabled={!paused}
        >
          ▶ Resume
        </button>
      </div>
      <div className="hp-title">
        <div>
          <h3 className="font-display">Participants</h3>
          <small>{`${count}/${all.length} want to skip`}</small>
        </div>
        <button
          type="button"
          className="hp-skipbtn"
          onClick={() =>
            askHost({
              type: 'skip',
              text: `Skip the ${categories[cat]} category?`,
              yes: 'Skip',
            })
          }
          disabled={!everyone || !categories[cat]}
        >
          ⏭ Skip category
        </button>
      </div>
      <div className="hp-meter">
        <u style={{ width: `${all.length ? (count / all.length) * 100 : 0}%` }} />
      </div>
      <div className="sq-list">
        {all.map((t) => {
          const leading = bid && teams[bid.team]?.id === t.id;
          return (
            <div
              key={t.id}
              className={`hp-row ${isDone(t) ? 'done' : ''}`}
              style={{ '--team': t.color }}
            >
              <i className="hp-badge font-display">{t.id}</i>
              <span>
                <strong className="font-display">{t.name}</strong>
                <small>
                  {`@${users[t.id]}${t.id === 'MUM' ? ' • You' : ''}`}
                </small>
              </span>
              <em>{isDone(t) ? '⏭ Skip' : ''}</em>
              {t.id === 'MUM' ? (
                <b />
              ) : (
                <button
                  type="button"
                  title="Remove participant"
                  aria-label={`Remove ${t.name}`}
                  onClick={() =>
                    askHost({
                      type: 'remove',
                      id: t.id,
                      text: `Remove ${t.name} (@${users[t.id]}) from the room?${leading ? ' Their highest bid will be cancelled.' : ''}`,
                      yes: 'Remove',
                    })
                  }
                >
                  ✕
                </button>
              )}
            </div>
          );
        })}
      </div>
      <button
        type="button"
        className="hp-end"
        onClick={() =>
          askHost({
            type: 'close',
            text: 'Close this room permanently? The auction session will end.',
            yes: 'Close room',
          })
        }
      >
        ⏻ Close room
      </button>
    </aside>
  );
}
