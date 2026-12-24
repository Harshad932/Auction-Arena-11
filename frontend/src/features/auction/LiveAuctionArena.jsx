import { useCallback, useEffect, useRef, useState } from 'react';
import { knock, resumeAudio, tone } from './auctionAudio';
import {
  INITIAL_READY,
  INITIAL_RIVAL_PURSES,
  categories,
  extraTeams,
  increment,
  lots,
  money,
  startingSquad,
  teams,
  tiltCard,
  turn,
  untiltCard,
  users,
} from './auctionData';
import {
  Entrance,
  Gavel,
  PlayerCard,
  Reveal,
} from './components/AuctionVisuals';
import HostControlsDrawer from './components/HostControlsDrawer';
import SquadDrawer from './components/SquadDrawer';
import './liveAuction.css';

export default function LiveAuctionArena({
  isHost = false,
  roomLabel = '402B',
  hostHandle = 'harshad',
  onCloseRoom,
  isClosingRoom = false,
  onExitArena,
}) {
  const [view, setView] = useState('entrance');
  const [index, setIndex] = useState(0);
  const [bid, setBid] = useState(null);
  const [seconds, setSeconds] = useState(15);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [withdrawn, setWithdrawn] = useState(false);
  const [squad, setSquad] = useState(startingSquad);
  const [overlay, setOverlay] = useState(false);
  const [pulse, setPulse] = useState(0);
  const [feed, setFeed] = useState([
    { id: 0, text: `${lots[0].first} ${lots[0].last} enters the arena` },
  ]);
  const [sound, setSound] = useState(true);
  const [done, setDone] = useState(false);
  const [left, setLeft] = useState(false);
  const [confirm, ask] = useState(null);
  const [filter, setFilter] = useState('All');
  const [purses, setPurses] = useState(INITIAL_RIVAL_PURSES);
  const [offset, setOffset] = useState(0);
  const [phase, setPhase] = useState('hammer');
  const [search, setSearch] = useState('');
  const [picked, pick] = useState(null);
  const [sort, setSort] = useState({ key: 'cost', dir: -1 });
  const [menu, setMenu] = useState(false);
  const [hostOpen, setHostOpen] = useState(false);
  const [hostAsk, setHostAsk] = useState(null);
  const [closeError, setCloseError] = useState('');
  const [removed, setRemoved] = useState([]);
  const [cat, setCat] = useState(0);
  const [ready, setReady] = useState(INITIAL_READY);

  const feedIdRef = useRef(1);
  const introRef = useRef(null);
  const introCardRef = useRef(null);
  const playerCardRef = useRef(null);
  const teamsRowRef = useRef(null);

  const lot = lots[index];
  const leader = bid ? teams[bid.team] : null;
  const purse = 120 - squad.reduce((sum, entry) => sum + entry.price, 0);
  const overseas = squad.filter((entry) => entry.country !== 'India').length;
  const nextBid = bid
    ? Math.round((bid.value + increment(bid.value)) * 100) / 100
    : lot.base;
  const spent = 120 - purse;
  const me = teams[0];
  const mine = bid?.team === 0;
  const state = paused
    ? 'Paused'
    : withdrawn
      ? 'Withdrawn'
      : mine
        ? 'Highest bidder'
        : bid?.outbid
          ? 'Outbid'
          : 'Live';
  const inc = bid ? Math.round((nextBid - bid.value) * 100) : 0;
  const totalRivals = teams.length - 1 + extraTeams.length - removed.length;
  const over = view === 'sold' || view === 'unsold';

  const track = useCallback((text) => {
    const id = feedIdRef.current++;
    setFeed((old) => [{ id, text }, ...old].slice(0, 4));
  }, []);

  const askHost = useCallback(
    (payload) => {
      if (!isHost) return;
      setCloseError('');
      setHostAsk(payload);
    },
    [isHost]
  );

  // Close host panel automatically if host flag ever becomes false
  useEffect(() => {
    if (!isHost) {
      setHostOpen(false);
      setHostAsk(null);
    }
  }, [isHost]);

  // Unlock Web Audio on first pointer interaction
  useEffect(() => {
    window.addEventListener('pointerdown', resumeAudio);
    return () => {
      window.removeEventListener('pointerdown', resumeAudio);
      window.speechSynthesis?.cancel();
    };
  }, []);

  // Keyboard Escape closes open modals/drawers
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (confirm) {
        ask(null);
      } else if (hostAsk && !isClosingRoom) {
        setHostAsk(null);
      } else if (picked) {
        pick(null);
      } else if (menu) {
        setMenu(false);
      } else if (overlay) {
        setOverlay(false);
        setSearch('');
        setFilter('All');
      } else if (hostOpen) {
        setHostOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirm, hostAsk, hostOpen, isClosingRoom, menu, overlay, picked]);

  const startBidding = useCallback(() => {
    setView('live');
    setRunning(true);
    track('Bidding is open');
  }, [track]);

  const restart = useCallback(() => {
    setView('entrance');
    setIndex(0);
    setBid(null);
    setSeconds(15);
    setPaused(false);
    setRunning(false);
    setWithdrawn(false);
    setPulse(0);
    setSquad(startingSquad);
    setPurses(INITIAL_RIVAL_PURSES);
    track(`${lots[0].first} ${lots[0].last} is in the tunnel`);
  }, [track]);

  const advance = useCallback(() => {
    if (index === lots.length - 1) {
      restart();
      return;
    }
    const nextIdx = index + 1;
    setIndex(nextIdx);
    setView('entrance');
    setBid(null);
    setSeconds(15);
    setPaused(false);
    setWithdrawn(false);
    setRunning(false);
    setPulse(0);
    track(`${lots[nextIdx].first} ${lots[nextIdx].last} is in the tunnel`);
  }, [index, restart, track]);

  // Countdown tick
  useEffect(() => {
    if (!running || paused || view !== 'live') return undefined;
    const timer = window.setInterval(
      () => setSeconds((s) => Math.max(s - 1, 0)),
      1000
    );
    return () => window.clearInterval(timer);
  }, [running, paused, view]);

  // Lot resolution when timer reaches 0
  useEffect(() => {
    if (view !== 'live' || seconds !== 0) return;
    setRunning(false);
    if (!bid) {
      setView('unsold');
      setOverlay(false);
      track(`${lot.first} ${lot.last} goes unsold`);
    } else {
      setView('sold');
      setOverlay(false);
      ask(null);
      if (bid.team > 0) {
        setPurses((old) =>
          old.map((v, i) => (i === bid.team - 1 ? v - bid.value : v))
        );
      }
      if (bid.team === 0) {
        setSquad((old) => [
          ...old,
          {
            name: `${lot.first} ${lot.last}`,
            initials: lot.initials,
            role: lot.role,
            country: lot.country,
            style: lot.style,
            price: bid.value,
            image: lot.image,
          },
        ]);
      }
      track(`${teams[bid.team].id} wins ${lot.last} for ${money(bid.value)} Cr`);
    }
  }, [bid, lot, seconds, track, view]);

  // Simulated rival bids (frontend-only prototype behavior)
  useEffect(() => {
    if (
      view !== 'live' ||
      paused ||
      !running ||
      (bid && bid.team !== 0) ||
      (withdrawn && bid) ||
      pulse > 3 ||
      lot.image === 'curran'
    ) {
      return undefined;
    }

    const rival = window.setTimeout(
      () => {
        const team = (pulse % 2 || !bid ? [1, 2] : [2, 1]).find(
          (n) => !removed.includes(teams[n].id)
        );
        if (!team) return;
        const value = nextBid;
        setBid({ team, value, outbid: bid?.team === 0 || bid?.outbid });
        setSeconds(15);
        setPulse((p) => p + 1);
        track(
          `${teams[team].id} bids ${money(value)} Cr${bid ? ' · MUM outbid' : ''}`
        );
      },
      bid ? 3700 : 2200
    );

    return () => window.clearTimeout(rival);
  }, [bid, lot.image, nextBid, paused, pulse, removed, running, track, view, withdrawn]);

  // Player entrance animation
  useEffect(() => {
    if (view !== 'entrance') return undefined;
    window.scrollTo(0, 0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let doneTimer;

    const leaveTimer = window.setTimeout(() => {
      const intro = introRef.current;
      const card = introCardRef.current;
      const target = playerCardRef.current;
      if (intro && card && target) {
        const from = card.getBoundingClientRect();
        const to = target.getBoundingClientRect();
        intro.classList.add('is-leaving');
        if (!calm && from.width > 0 && from.height > 0) {
          card.animate(
            [
              { transform: 'none' },
              {
                transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})`,
              },
            ],
            {
              duration: 500,
              easing: 'cubic-bezier(.65,0,.25,1)',
              fill: 'forwards',
            }
          );
        }
      }
      doneTimer = window.setTimeout(startBidding, 550);
    }, 2000);

    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(doneTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [index, startBidding, view]);

  // Bid chime
  useEffect(() => {
    if (sound && view === 'live' && pulse) {
      tone(160, 0, 0.09, 'square');
      tone(660, 0.07);
      tone(990, 0.16, 0.2);
    }
  }, [pulse, sound, view]);

  // Final 5-second countdown audio / speech
  useEffect(() => {
    if (!sound || view !== 'live' || paused || seconds > 5 || seconds < 1) return;
    if (seconds > 3 || !window.speechSynthesis) {
      tone(880, 0, 0.06, 'sine');
      return;
    }
    const voice = new SpeechSynthesisUtterance(['One', 'Two', 'Three'][seconds - 1]);
    voice.lang = 'en-IN';
    voice.rate = 1.15;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(voice);
  }, [paused, seconds, sound, view]);

  // Gavel -> reveal -> advance sequence
  useEffect(() => {
    setPhase('hammer');
    if (view !== 'sold' && view !== 'unsold') return undefined;
    const say = window.setTimeout(() => {
      if (!sound || !window.speechSynthesis) return;
      const call = new SpeechSynthesisUtterance(
        view === 'sold' ? 'Sold!' : 'Unsold.'
      );
      call.lang = 'en-IN';
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(call);
    }, 900);
    if (sound) knock(2.4);
    const show = window.setTimeout(() => setPhase('reveal'), 3200);
    const end = window.setTimeout(advance, 7300);
    return () => {
      window.clearTimeout(say);
      window.clearTimeout(show);
      window.clearTimeout(end);
    };
  }, [advance, index, sound, view]);

  const placeBid = () => {
    if (
      paused ||
      view !== 'live' ||
      seconds === 0 ||
      withdrawn ||
      bid?.team === 0 ||
      squad.length >= 20 ||
      (lot.country !== 'India' && overseas >= 8) ||
      purse - nextBid < Math.max(0, 15 - squad.length - 1) * 0.3
    ) {
      return;
    }
    setBid({ team: 0, value: nextBid });
    setSeconds(15);
    setRunning(true);
    setPulse((p) => p + 1);
    track(`MUM bids ${money(nextBid)} Cr`);
  };

  const togglePause = () => {
    if (!isHost) return;
    setPaused((prev) => {
      const next = !prev;
      if (!next) setRunning(true);
      track(next ? 'Host paused the auction' : 'Host resumed the auction');
      return next;
    });
  };

  const slideTeams = (dir) => {
    if (totalRivals <= 4) return;
    setOffset((old) => (old + dir + totalRivals) % totalRivals);
    window.setTimeout(() => {
      const row = teamsRowRef.current;
      if (!row) return;
      Array.from(row.children).forEach((card) => {
        card.animate?.(
          [
            { transform: `translateX(${dir * (card.offsetWidth + 10)}px)` },
            { transform: 'none' },
          ],
          { duration: 350, easing: 'ease-out' }
        );
      });
    }, 0);
  };

  const confirmHostAction = async () => {
    if (!isHost || !hostAsk) return;
    const { type, id } = hostAsk;

    if (type === 'remove') {
      setHostAsk(null);
      setRemoved((old) => [...old, id]);
      setOffset(0);
      track(`${id} was removed from the room`);
      if (view === 'live' && bid && teams[bid.team]?.id === id) {
        setBid(null);
        setSeconds(15);
      }
      return;
    }

    if (type === 'skip') {
      setHostAsk(null);
      track(`${categories[cat]} category skipped`);
      setCat((old) => old + 1);
      setReady({});
      setDone(false);
      return;
    }

    if (type === 'close') {
      window.speechSynthesis?.cancel();
      if (onCloseRoom) {
        setCloseError('');
        try {
          await onCloseRoom();
        } catch (err) {
          setCloseError(
            err?.data?.message || 'Unable to close this room right now.'
          );
          return;
        }
      }
      setHostAsk(null);
      setHostOpen(false);
      setRunning(false);
      setView('closed');
    }
  };

  const acceptModal = () => {
    const action = confirm;
    ask(null);
    if (action === 'leave') {
      window.speechSynthesis?.cancel();
      setLeft(true);
      setRunning(false);
    } else if (action === 'withdraw') {
      setWithdrawn(true);
      track('MUM withdrew from this player');
    }
  };

  const why = paused
    ? 'Auction is paused.'
    : view !== 'live' || seconds === 0
      ? 'Bidding is not open yet.'
      : withdrawn
        ? 'You withdrew from this player.'
        : bid?.team === 0
          ? 'You are already the highest bidder.'
          : squad.length >= 20
            ? 'Your squad is full (20).'
            : lot.country !== 'India' && overseas >= 8
              ? 'Overseas limit of 8 reached.'
              : purse < nextBid
                ? "You can't afford this bid."
                : purse - nextBid < Math.max(0, 15 - squad.length - 1) * 0.3
                  ? 'You must keep enough purse to reach 15 players.'
                  : '';

  const bar = (name, value, max) => (
    <div className="mx-bar">
      <p>
        {name}
        <b>{`${value} / ${max}`}</b>
      </p>
      <i>
        <u style={{ width: `${(value / max) * 100}%` }} />
      </i>
    </div>
  );

  const line = (name, value) => (
    <p className="mx-line">
      {name}
      <b>{value}</b>
    </p>
  );

  if (left) {
    return (
      <div className="aa-live-auction">
        <div className="bx bx-left">
          <h1 className="font-display">You left the room</h1>
          <div className="bx-row" style={{ justifyContent: 'center' }}>
            <button
              type="button"
              className="bx-btn on"
              onClick={() => {
                setLeft(false);
                setRunning(view === 'live');
              }}
            >
              Rejoin
            </button>
            {onExitArena ? (
              <button
                type="button"
                className="bx-btn"
                onClick={onExitArena}
              >
                Back to Dashboard
              </button>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  if (view === 'closed') {
    return (
      <div className="aa-live-auction">
        <div className="bx bx-left">
          <h1 className="font-display">Room closed</h1>
          <p>This auction session has ended.</p>
          {onExitArena ? (
            <div className="bx-row" style={{ justifyContent: 'center' }}>
              <button
                type="button"
                className="bx-btn on"
                onClick={onExitArena}
              >
                Back to Dashboard
              </button>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  const rivalCards = turn(
    [...teams.slice(1), ...extraTeams]
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => !removed.includes(t.id)),
    offset
  ).slice(0, 4);

  return (
    <div className="aa-live-auction">
      <div className={`bx ${seconds <= 5 ? 'urgent' : ''}`}>
        <header className="mx-head">
          <svg
            viewBox="0 0 48 56"
            width={48}
            height={56}
            fill="none"
            stroke="#f4ca78"
            strokeWidth={2.5}
            aria-hidden="true"
          >
            <path d="M12 14h24v8c0 9-5 14-12 14s-12-5-12-14zM12 18H4c0 8 4 11 10 11M36 18h8c0 8-4 11-10 11M24 36v10M14 52h20l-3-6H17z" />
            <circle cx={24} cy={8} r={6} fill="#f4ca78" />
          </svg>
          <div className="mx-title">
            <h1 className="font-display">Auction Arena XI</h1>
            <small>{`${isHost ? 'Host arena' : 'Participant arena'} • Private room #${roomLabel}`}</small>
          </div>
          <nav>
            <span className="mx-hbtn host">{`⛨ Host @${hostHandle}`}</span>
            {isHost ? (
              <button
                type="button"
                className="mx-hbtn hp-open"
                onClick={() => {
                  setOverlay(false);
                  setHostOpen((prev) => !prev);
                }}
              >
                ⚙ Host controls
              </button>
            ) : null}
            <button
              type="button"
              className="mx-hbtn cyan"
              onClick={() => setSound((prev) => !prev)}
            >
              {sound ? '🔊 Sound on' : '🔇 Sound off'}
            </button>
            <span
              className={`mx-hbtn live ${paused ? 'off' : ''}`}
              role="status"
            >
              {paused ? '❚❚ Paused' : '● Live'}
            </span>
            <button
              type="button"
              className="mx-hbtn"
              onClick={() => {
                setHostOpen(false);
                setOverlay(true);
              }}
            >
              {`Squad ${squad.length}/20`}
            </button>
            <button
              type="button"
              className="mx-hbtn red"
              onClick={() => ask('leave')}
            >
              Leave room →
            </button>
          </nav>
        </header>

        <main className="mx-main">
          <div className="bx-cardwrap">
            <div
              ref={playerCardRef}
              data-player-card="true"
              className="mx-card"
              onMouseMove={tiltCard}
              onMouseLeave={untiltCard}
            >
              <PlayerCard lot={lot} />
            </div>
            {over && phase === 'hammer' ? <Gavel /> : null}
          </div>

          <section className="mx-center">
            <div className="bx-clock" role="timer">
              <svg viewBox="0 0 40 40" aria-hidden="true">
                <circle cx={20} cy={20} r={17} />
                <circle
                  cx={20}
                  cy={20}
                  r={17}
                  pathLength={100}
                  strokeDasharray={`${(seconds / 15) * 100} 100`}
                />
              </svg>
              <div>
                <strong key={seconds} className="font-display">
                  {`00:${String(seconds).padStart(2, '0')}s`}
                </strong>
                <small>{paused ? 'Frozen' : 'Resets to 15s'}</small>
              </div>
            </div>
            {state !== 'Live' ? (
              <span
                className={`bx-state ${state.split(' ')[0].toLowerCase()}`}
                role="status"
              >
                {state}
              </span>
            ) : null}
            <h2>{bid ? 'Current highest bid' : 'Starting price'}</h2>
            <div key={pulse} className="mx-price font-display">
              {`${money(bid?.value ?? lot.base)} CR`}
            </div>
            <div
              key={`lead${pulse}`}
              className="mx-leader"
              style={{ '--team': leader?.color ?? '#3a5472' }}
            >
              <strong className="font-display">{leader?.id ?? '?'}</strong>
              <div>
                <b>{leader?.name ?? 'No bids yet'}</b>
                <small>
                  {leader ? `@${users[leader.id]}` : 'Be the first to bid'}
                </small>
              </div>
              {leader ? <em>Highest bid</em> : null}
            </div>
          </section>

          <aside className="mx-mine">
            <div className="mx-minehead">
              <strong className="font-display">{me.id}</strong>
              <div>
                <small>My franchise</small>
                <h3 className="font-display">{me.name}</h3>
                <small>
                  {done ? '(You) • Done with category' : '(You)'}
                </small>
              </div>
            </div>
            <div className="mx-body">
              {line('Total purse', '₹120.00 CR')}
              {line('Spent', `${money(spent)} CR`)}
              <div className="mx-remain">
                <small>Remaining purse</small>
                <strong className="font-display">{`${money(purse)} CR`}</strong>
              </div>
              {bar('Squad', squad.length, 20)}
              {bar('Overseas', overseas, 8)}
              <button
                type="button"
                className="mx-view"
                onClick={() => {
                  setHostOpen(false);
                  setOverlay(true);
                }}
              >
                {`My Squad (${squad.length}) →`}
              </button>
            </div>
            <div className="deck">
              <button
                type="button"
                className="mx-go font-display"
                onClick={placeBid}
                disabled={Boolean(why)}
              >
                <span>{mine ? 'You are leading' : 'Place bid'}</span>
                {!mine ? (
                  <strong>{`₹${nextBid.toFixed(2)} Cr`}</strong>
                ) : null}
                {inc && !mine ? <em>{`+${inc}L`}</em> : null}
              </button>
              <div className="deck-row">
                <button
                  type="button"
                  className="deck-out"
                  onClick={() => ask('withdraw')}
                  disabled={withdrawn || mine}
                >
                  {withdrawn ? '✕ Withdrawn' : '✕ Withdraw'}
                </button>
                <button
                  type="button"
                  className={`deck-done ${done ? 'on' : ''}`}
                  onClick={() => {
                    setDone((prev) => {
                      const next = !prev;
                      track(
                        next
                          ? 'MUM is done with this category'
                          : 'MUM is active again'
                      );
                      return next;
                    });
                  }}
                >
                  {done ? '✓ Category done' : 'Done with category'}
                </button>
              </div>
              <p className="mx-note">
                {why || '“Done” is only a signal. You can still bid.'}
              </p>
            </div>
          </aside>
        </main>

        <footer className="mx-foot">
          <section>
            <div className="mx-slider">
              <button
                type="button"
                className="mx-arrow"
                onClick={() => slideTeams(-1)}
                disabled={totalRivals <= 4}
                aria-label="Previous franchises"
              >
                ‹
              </button>
              <div ref={teamsRowRef} className="mx-teams">
                {rivalCards.map(({ t, i }) => {
                  const isLead = bid?.team === i + 1;
                  return (
                    <div
                      key={t.id}
                      className={`${isLead ? 'lead' : ''} ${ready[t.id] ? 'skipping' : ''}`}
                      style={{ '--team': t.color }}
                    >
                      <strong className="font-display">{t.id}</strong>
                      <span className="font-display">{`${t.id} • ${t.name}`}</span>
                      <small>{`@${users[t.id]}`}</small>
                      <b>
                        {'Purse: '}
                        <i>{`₹${(purses[i] ?? t.purse).toFixed(2)} CR`}</i>
                      </b>
                      {ready[t.id] ? (
                        <mark className="hp-flag">⏭ Wants skip</mark>
                      ) : null}
                      <em>
                        {isLead
                          ? 'Leading'
                          : feed.some((x) => x.text.startsWith(t.id))
                            ? 'Bidding'
                            : 'Waiting'}
                      </em>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                className="mx-arrow"
                onClick={() => slideTeams(1)}
                disabled={totalRivals <= 4}
                aria-label="Next franchises"
              >
                ›
              </button>
            </div>
          </section>
          <section className="mx-feed">
            <h4>
              Live bidding feed
              <em>● Live</em>
            </h4>
            {feed.map((item) => (
              <p key={item.id}>{item.text}</p>
            ))}
          </section>
        </footer>

        <div className="bx-toasts" aria-live="polite">
          {feed.slice(0, 2).map((t) => (
            <div
              key={t.id}
              style={{
                '--team':
                  teams.find((x) => t.text.startsWith(x.id))?.color ?? '#f4ca78',
              }}
            >
              {t.text}
            </div>
          ))}
        </div>

        {overlay ? (
          <SquadDrawer
            squad={squad}
            purse={purse}
            overseas={overseas}
            view={view}
            paused={paused}
            seconds={seconds}
            lot={lot}
            bid={bid}
            hostHandle={hostHandle}
            search={search}
            setSearch={setSearch}
            filter={filter}
            setFilter={setFilter}
            sort={sort}
            setSort={setSort}
            menu={menu}
            setMenu={setMenu}
            picked={picked}
            pick={pick}
            closeSquad={() => {
              setOverlay(false);
              pick(null);
              setSearch('');
              setFilter('All');
              setMenu(false);
            }}
          />
        ) : null}

        {isHost && hostOpen ? (
          <HostControlsDrawer
            roomLabel={roomLabel}
            hostHandle={hostHandle}
            paused={paused}
            view={view}
            seconds={seconds}
            cat={cat}
            done={done}
            ready={ready}
            removed={removed}
            bid={bid}
            togglePause={togglePause}
            askHost={askHost}
            closeHost={() => setHostOpen(false)}
          />
        ) : null}

        {isHost && hostAsk ? (
          <div className="bx-modal">
            <div role="alertdialog">
              <p>{hostAsk.text}</p>
              {closeError ? (
                <p style={{ color: '#ff6b81', fontSize: '0.85rem' }}>
                  {closeError}
                </p>
              ) : null}
              <div className="bx-row">
                <button
                  type="button"
                  className="bx-btn"
                  disabled={isClosingRoom}
                  onClick={() => {
                    setCloseError('');
                    setHostAsk(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="bx-btn danger"
                  disabled={isClosingRoom}
                  onClick={confirmHostAction}
                >
                  {hostAsk.type === 'close' && isClosingRoom
                    ? 'Closing...'
                    : hostAsk.yes}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {confirm ? (
          <div className="bx-modal">
            <div role="alertdialog">
              <p>
                {confirm === 'leave'
                  ? 'Leave this auction room?'
                  : `Withdraw from ${lot.last}? You can't bid on this player again.`}
              </p>
              <div className="bx-row">
                <button
                  type="button"
                  className="bx-btn"
                  onClick={() => ask(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="bx-btn danger"
                  onClick={acceptModal}
                >
                  {confirm === 'leave' ? 'Leave room' : 'Withdraw'}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {over && phase === 'reveal' ? (
          <Reveal key="reveal" lot={lot} bid={bid} leader={leader} />
        ) : null}

        {view === 'entrance' ? (
          <Entrance
            key={`intro-${index}`}
            ref={introRef}
            cardRef={introCardRef}
            lot={lot}
          />
        ) : null}
      </div>
    </div>
  );
}
