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
          onClick={() => {
            const impact = session?.skipCategoryImpact;
            const atRisk = impact?.willDisqualifyTeams || [];
            const warningText =
              atRisk.length > 0
                ? ` Warning: skipping leaves ${atRisk.map((t) => `${t.abbreviation} (${t.squadCount}→max ${t.maxPossibleAfterSkip})`).join(', ')} mathematically unable to reach 15 players!`
                : '';
            askHost({
              type: 'skip',
              text: `Skip ${impact?.pendingInCurrentCategory ?? 'remaining'} pending player(s) in ${session?.currentCategoryLabel || 'current'}? The current player will finish normally.${warningText}`,
              yes: 'Skip remaining',
            });
          }}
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
              <>
                <button
                  type="button"
                  title={`Make ${f.teamName} Host`}
                  aria-label={`Transfer host to ${f.teamName}`}
                  disabled={Boolean(busyAction)}
                  onClick={() =>
                    askHost({
                      type: 'transferHost',
                      userId: f.userId,
                      text: `Transfer Host controls to ${f.teamName} (@${f.username})? You will remain in the auction as a normal owner.`,
                      yes: 'Make Host',
                    })
                  }
                  style={{ color: '#fbbf24', marginRight: 2 }}
                >
                  ★
                </button>
                <button
                  type="button"
                  title="Remove participant"
                  aria-label={`Remove ${f.teamName}`}
                  disabled={Boolean(busyAction)}
                  onClick={() =>
                    askHost({
                      type: 'remove',
                      userId: f.userId,
                      text: `Remove ${f.teamName} (@${f.username}) from the room?${f.isLeading ? ' Their highest bid will remain standing unless outbid.' : ''}`,
                      yes: 'Remove',
                    })
                  }
                >
                  ✕
                </button>
              </>
            )}
          </div>
        ))}
      </div>
      <button
        type="button"
        className="hp-end"
        disabled={Boolean(busyAction) || Boolean(session?.closeVote?.active)}
        onClick={() =>
          askHost({
            type: 'closeVote',
            text: 'Start a 30-second majority vote (>50% of active owners must agree) to close this live auction for everyone?',
            yes: 'Start Vote',
          })
        }
      >
        {session?.closeVote?.active ? 'Vote in progress...' : '⏻ Start Close Vote (30s)'}
      </button>
    </aside>
  );
}
