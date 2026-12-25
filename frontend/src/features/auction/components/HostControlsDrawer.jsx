export default function HostControlsDrawer({
  roomLabel,
  hostHandle,
  session,
  franchises,
  seconds,
  busyAction,
  onPause,
  onResume,
  askHost,
  closeHost,
}) {
  const paused = Boolean(session?.isPaused);
  const phase = session?.phase;
  const count = session?.skipVotesCount ?? 0;
  const total = session?.activeFranchiseCount ?? franchises.length;
  const canSkip = Boolean(session?.canSkipCategory);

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
            : phase === 'BIDDING'
              ? `● Live ${seconds}s`
              : phase === 'COMPLETED'
                ? '✓ Completed'
                : '● Between lots'}
        </span>
        {phase === 'COMPLETED'
          ? 'All done'
          : `${session?.currentCategoryLabel || 'Marquee'} category`}
      </p>
      <div className="hp-switch">
        <button
          type="button"
          className="stop"
          onClick={onPause}
          disabled={paused || phase !== 'BIDDING' || Boolean(busyAction)}
        >
          ❚❚ Pause
        </button>
        <button
          type="button"
          className="go"
          onClick={onResume}
          disabled={!paused || Boolean(busyAction)}
        >
          ▶ Resume
        </button>
      </div>
      <div className="hp-title">
        <div>
          <h3 className="font-display">Participants</h3>
          <small>{`${count}/${total} want to skip`}</small>
        </div>
        <button
          type="button"
          className="hp-skipbtn"
          onClick={() =>
            askHost({
              type: 'skip',
              text: `Skip the ${session?.currentCategoryLabel || 'current'} category?`,
              yes: 'Skip',
            })
          }
          disabled={!canSkip || Boolean(busyAction)}
        >
          ⏭ Skip category
        </button>
      </div>
      <div className="hp-meter">
        <u style={{ width: `${total > 0 ? (count / total) * 100 : 0}%` }} />
      </div>
      <div className="sq-list">
        {franchises.map((f) => (
          <div
            key={f.id}
            className={`hp-row ${f.isDoneWithCategory ? 'done' : ''}`}
            style={{ '--team': f.teamColour }}
          >
            <i className="hp-badge font-display">{f.abbreviation}</i>
            <span>
              <strong className="font-display">{f.teamName}</strong>
              <small>{`@${f.username}${f.isHost ? ' • You' : ''}`}</small>
            </span>
            <em>{f.isDoneWithCategory ? '⏭ Skip' : ''}</em>
            {f.isHost ? (
              <b />
            ) : (
              <button
                type="button"
                title="Remove participant"
                aria-label={`Remove ${f.teamName}`}
                disabled={Boolean(busyAction)}
                onClick={() =>
                  askHost({
                    type: 'remove',
                    userId: f.userId,
                    text: `Remove ${f.teamName} (@${f.username}) from the room?${f.isLeading ? ' Their highest bid will be cancelled.' : ''}`,
                    yes: 'Remove',
                  })
                }
              >
                ✕
              </button>
            )}
          </div>
        ))}
      </div>
      <button
        type="button"
        className="hp-end"
        disabled={Boolean(busyAction)}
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
