import { useEffect, useMemo, useRef, useState } from 'react';
import { cancelAudio, knock, resumeAudio, tone } from './auctionAudio';
import { tiltCard, turn, untiltCard } from './auctionData';
import {
  Entrance,
  formatMoneyCr,
  Gavel,
  PlayerCard,
  Reveal,
} from './components/AuctionVisuals';
import CategoryPoolDrawer from './components/CategoryPoolDrawer';
import CategoryPoolOverlay from './components/CategoryPoolOverlay';
import HostControlsDrawer from './components/HostControlsDrawer';
import SquadDrawer from './components/SquadDrawer';
import './liveAuction.css';

export default function LiveAuctionArena({
  auctionState,
  onPlaceBid,
  onWithdraw,
  onToggleSkipVote,
  onPause,
  onResume,
  onSkipCategory,
  onInitiateCloseVote,
  onCastCloseVote,
  onTransferHost,
  onInitiateHostTransferVote,
  onCastHostTransferVote,
  onConfirmHostHere,
  onRemoveParticipant,
  onLeaveRoom,
  busyAction,
  noticeMessage,
}) {
  const {
    room,
    session,
    currentLot,
    myFranchise,
    franchises,
    mySquad,
    categoryPool,
    categoryCounts,
    feed,
  } = auctionState;

  const isHost = Boolean(room?.isHost);
  const roomLabel = room?.roomCode || 'ARENA';
  const hostHandle = room?.hostUsername || 'host';
  const phase = session?.phase || 'INTRO';
  const paused = Boolean(session?.isPaused);
  const player = currentLot?.player || null;
  const leader = session?.highestBidder || null;

  const [sound, setSound] = useState(true);
  const [overlay, setOverlay] = useState(false);
  const [poolOpen, setPoolOpen] = useState(false);
  const [pickedPoolLotId, setPickedPoolLotId] = useState(null);
  const [poolSeconds, setPoolSeconds] = useState(5);
  const [hostOpen, setHostOpen] = useState(false);
  const [hostAsk, setHostAsk] = useState(null);
  const [confirm, ask] = useState(null);
  const [actionError, setActionError] = useState('');
  const [modalError, setModalError] = useState('');
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [picked, pick] = useState(null);
  const [sort, setSort] = useState({ key: 'cost', dir: -1 });
  const [menu, setMenu] = useState(false);
  const [offset, setOffset] = useState(0);
  const [seconds, setSeconds] = useState(15);
  const [voteSeconds, setVoteSeconds] = useState(0);
  const [voteError, setVoteError] = useState('');
  const [hostVoteSeconds, setHostVoteSeconds] = useState(0);
  const [hostVoteError, setHostVoteError] = useState('');
  const [hostCooldownSec, setHostCooldownSec] = useState(0);

  const serverOffsetRef = useRef(0);
  const prevBidRef = useRef({ lotId: null, bidCount: 0 });
  const prevHammerLotRef = useRef(null);
  const prevSecondRef = useRef(null);
  const introRef = useRef(null);
  const introCardRef = useRef(null);
  const playerCardRef = useRef(null);
  const teamsRowRef = useRef(null);

  // Sync clock offset with server
  useEffect(() => {
    if (auctionState?.serverNow) {
      serverOffsetRef.current = auctionState.serverNow - Date.now();
    }
  }, [auctionState?.serverNow]);

  // Smooth countdown timer derived from authoritative server phaseEndsAt
  useEffect(() => {
    const computeSeconds = () => {
      if (phase === 'HAMMER' || phase === 'REVEAL') {
        return 0;
      }
      if (phase === 'INTRO') {
        return 15;
      }
      if (paused) {
        return Math.max(0, Math.ceil((session?.remainingMs ?? 0) / 1000));
      }
      if (!session?.phaseEndsAt || phase !== 'BIDDING') {
        return 0;
      }
      const approxServerNow = Date.now() + serverOffsetRef.current;
      return Math.max(0, Math.ceil((session.phaseEndsAt - approxServerNow) / 1000));
    };

    setSeconds(computeSeconds());
    if (paused || phase !== 'BIDDING') return undefined;

    const timer = window.setInterval(() => {
      setSeconds(computeSeconds());
    }, 200);
    return () => window.clearInterval(timer);
  }, [paused, phase, session?.phaseEndsAt, session?.remainingMs]);

  // Countdown for the 5-second category pool preview screen
  useEffect(() => {
    if (phase !== 'POOL_PREVIEW') return undefined;
    const computePoolSeconds = () => {
      if (!session?.phaseEndsAt) return 5;
      const approxServerNow = Date.now() + serverOffsetRef.current;
      return Math.max(0, Math.ceil((session.phaseEndsAt - approxServerNow) / 1000));
    };
    setPoolSeconds(computePoolSeconds());
    const timer = window.setInterval(() => {
      setPoolSeconds(computePoolSeconds());
    }, 150);
    return () => window.clearInterval(timer);
  }, [phase, session?.phaseEndsAt]);

  // Countdown for active 30s close-room majority vote
  useEffect(() => {
    const cv = session?.closeVote;
    if (!cv?.active || !cv.endsAt) {
      setVoteSeconds(0);
      setVoteError('');
      return undefined;
    }
    const update = () => {
      const approxNow = Date.now() + serverOffsetRef.current;
      setVoteSeconds(Math.max(0, Math.ceil((cv.endsAt - approxNow) / 1000)));
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [session?.closeVote]);

  // Countdown for active 30s AFK host-transfer vote & 2m cooldown
  useEffect(() => {
    const hv = session?.hostTransferVote;
    if (!hv) {
      setHostVoteSeconds(0);
      setHostCooldownSec(0);
      setHostVoteError('');
      return undefined;
    }
    const update = () => {
      const approxNow = Date.now() + serverOffsetRef.current;
      if (hv.active && hv.endsAt) {
        setHostVoteSeconds(Math.max(0, Math.ceil((hv.endsAt - approxNow) / 1000)));
      } else {
        setHostVoteSeconds(0);
        setHostVoteError('');
      }
      if (hv.cooldownEndsAt) {
        setHostCooldownSec(Math.max(0, Math.ceil((hv.cooldownEndsAt - approxNow) / 1000)));
      } else {
        setHostCooldownSec(0);
      }
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [session?.hostTransferVote]);

  // Ensure host controls cannot remain open if not host
  useEffect(() => {
    if (!isHost) {
      setHostOpen(false);
      setHostAsk(null);
    }
  }, [isHost]);

  // Unlock Web Audio on pointer down
  useEffect(() => {
    window.addEventListener('pointerdown', resumeAudio);
    return () => {
      window.removeEventListener('pointerdown', resumeAudio);
      window.speechSynthesis?.cancel();
    };
  }, []);

  // Escape closes drawers and modals
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (confirm && !busyAction) {
        setModalError('');
        ask(null);
      } else if (hostAsk && !busyAction) {
        setModalError('');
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
  }, [busyAction, confirm, hostAsk, hostOpen, menu, overlay, picked]);

  // Intro 3D flip fly-to-card animation
  useEffect(() => {
    if (phase !== 'INTRO' || !currentLot?.id) return undefined;
    window.scrollTo(0, 0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const remain = session?.phaseEndsAt
      ? session.phaseEndsAt - (Date.now() + serverOffsetRef.current)
      : 2000;
    const flyDelay = Math.max(250, remain - 550);

    const leaveTimer = window.setTimeout(() => {
      const intro = introRef.current;
      const card = introCardRef.current;
      const target = playerCardRef.current;
      if (intro && card && target) {
        const from = card.getBoundingClientRect();
        const to = target.getBoundingClientRect();
        intro.classList.add('is-leaving');
        if (!calm && from.width > 0 && from.height > 0 && to.width > 0) {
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
    }, flyDelay);

    return () => {
      window.clearTimeout(leaveTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [currentLot?.id, phase, session?.phaseEndsAt]);

  // Close overlays only during the 5s unclickable POOL_PREVIEW screen.
  // Keep Host Controls, My Squad, and Pool panels open through HAMMER / REVEAL / INTRO.
  useEffect(() => {
    if (phase === 'POOL_PREVIEW') {
      setOverlay(false);
      setPoolOpen(false);
      setPickedPoolLotId(null);
      setHostOpen(false);
      ask(null);
    } else if (phase === 'HAMMER' || phase === 'REVEAL') {
      ask(null);
    }
  }, [phase]);

  // Bid sound chime
  useEffect(() => {
    const lotId = currentLot?.id || null;
    const bidCount = session?.bidCount ?? 0;
    if (
      prevBidRef.current.lotId === lotId &&
      bidCount > prevBidRef.current.bidCount &&
      sound &&
      phase === 'BIDDING'
    ) {
      tone(160, 0, 0.09, 'square');
      tone(660, 0.07);
      tone(990, 0.16, 0.2);
    }
    prevBidRef.current = { lotId, bidCount };
  }, [currentLot?.id, phase, session?.bidCount, sound]);

  // Final 5-second beep / spoken countdown
  useEffect(() => {
    if (prevSecondRef.current === seconds) return;
    prevSecondRef.current = seconds;
    if (!sound || phase !== 'BIDDING' || paused || seconds > 5 || seconds < 1) return;
    if (seconds > 3 || !window.speechSynthesis) {
      tone(880, 0, 0.06, 'sine');
      return;
    }
    const voice = new SpeechSynthesisUtterance(['One', 'Two', 'Three'][seconds - 1]);
    voice.lang = 'en-IN';
    voice.rate = 1.15;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(voice);
  }, [paused, phase, seconds, sound]);

  const soundRef = useRef(sound);
  useEffect(() => {
    soundRef.current = sound;
    if (!sound) {
      cancelAudio();
      window.speechSynthesis?.cancel?.();
    }
  }, [sound]);

  // Gavel knock & Sold/Unsold call
  useEffect(() => {
    if (phase !== 'HAMMER' || !currentLot?.id) return undefined;
    if (prevHammerLotRef.current === currentLot.id) return undefined;
    prevHammerLotRef.current = currentLot.id;

    const sold = currentLot.status === 'SOLD';
    const sayTimer = window.setTimeout(() => {
      if (!soundRef.current || !window.speechSynthesis) return;
      const call = new SpeechSynthesisUtterance(sold ? 'Sold!' : 'Unsold.');
      call.lang = 'en-IN';
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(call);
    }, 900);
    if (soundRef.current) knock(2.4);
    return () => {
      window.clearTimeout(sayTimer);
      cancelAudio();
    };
  }, [currentLot?.id, currentLot?.status, phase]);

  // Reset offset if rival count drops
  const rivals = useMemo(
    () => (franchises || []).filter((f) => f.id !== myFranchise?.id),
    [franchises, myFranchise?.id]
  );

  useEffect(() => {
    if (rivals.length <= 4 && offset !== 0) {
      setOffset(0);
    } else if (rivals.length > 0 && offset >= rivals.length) {
      setOffset(0);
    }
  }, [offset, rivals.length]);

  const rivalCards = useMemo(
    () => turn(rivals, offset).slice(0, 4),
    [offset, rivals]
  );

  const slideTeams = (dir) => {
    if (rivals.length <= 4) return;
    setOffset((old) => (old + dir + rivals.length) % rivals.length);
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

  const handleBidClick = async () => {
    setActionError('');
    try {
      await onPlaceBid();
    } catch (err) {
      setActionError(err?.data?.message || 'Unable to place bid.');
    }
  };

  const categorySkipped = Boolean(session?.isCategorySkipped);
  const handleSkipVoteClick = async () => {
    if (categorySkipped) return;
    setActionError('');
    try {
      await onToggleSkipVote();
    } catch (err) {
      setActionError(err?.data?.message || 'Unable to update skip status.');
    }
  };

  const handlePauseClick = async () => {
    if (!isHost) return;
    setActionError('');
    try {
      await onPause();
    } catch (err) {
      setActionError(err?.data?.message || 'Unable to pause auction.');
    }
  };

  const handleResumeClick = async () => {
    if (!isHost) return;
    setActionError('');
    try {
      await onResume();
    } catch (err) {
      setActionError(err?.data?.message || 'Unable to resume auction.');
    }
  };

  const handleCastCloseVoteClick = async (approve) => {
    setVoteError('');
    try {
      await onCastCloseVote?.(approve);
    } catch (err) {
      setVoteError(err?.data?.message || 'Vote could not be recorded. It may have expired.');
    }
  };

  const handleRequestHostTransferClick = async () => {
    setActionError('');
    try {
      await onInitiateHostTransferVote?.();
    } catch (err) {
      setActionError(err?.data?.message || 'Could not start host transfer vote.');
    }
  };

  const handleCastHostTransferVoteClick = async (approve) => {
    setHostVoteError('');
    try {
      await onCastHostTransferVote?.(approve);
    } catch (err) {
      setHostVoteError(err?.data?.message || 'Vote could not be recorded. It may have expired.');
    }
  };

  const handleConfirmHostHereClick = async () => {
    setHostVoteError('');
    try {
      await onConfirmHostHere?.();
    } catch (err) {
      setHostVoteError(err?.data?.message || 'Could not cancel the vote right now.');
    }
  };

  const askHost = (payload) => {
    if (!isHost) return;
    setModalError('');
    setHostAsk(payload);
  };

  const confirmHostAction = async () => {
    if (!isHost || !hostAsk) return;
    setModalError('');
    try {
      if (hostAsk.type === 'remove') {
        await onRemoveParticipant(hostAsk.userId);
      } else if (hostAsk.type === 'transferHost') {
        await onTransferHost?.(hostAsk.userId);
        setHostOpen(false);
      } else if (hostAsk.type === 'skip') {
        await onSkipCategory();
      } else if (hostAsk.type === 'closeVote') {
        await onInitiateCloseVote?.();
      }
      setHostAsk(null);
    } catch (err) {
      setModalError(err?.data?.message || 'Action could not be completed.');
    }
  };

  const acceptConfirmModal = async () => {
    const action = confirm;
    setModalError('');
    try {
      if (action === 'withdraw') {
        await onWithdraw();
      } else if (action === 'leave') {
        window.speechSynthesis?.cancel();
        await onLeaveRoom();
      }
      ask(null);
    } catch (err) {
      setModalError(err?.data?.message || 'Action could not be completed.');
    }
  };

  const mine = Boolean(myFranchise?.isLeading);
  const withdrawn = Boolean(myFranchise?.isWithdrawn);
  const done = Boolean(myFranchise?.isDoneWithCategory);
  const why = myFranchise?.cannotBidReason || '';
  const isLotResolved = phase === 'HAMMER' || phase === 'REVEAL';
  const stateLabel = isLotResolved
    ? currentLot?.status === 'SOLD'
      ? 'Sold'
      : 'Unsold'
    : paused
      ? 'Paused'
      : withdrawn
        ? 'Withdrawn'
        : mine
          ? 'Highest bidder'
          : myFranchise?.isLeading === false &&
              session?.bidCount > 0 &&
              franchises?.some((f) => f.id === myFranchise?.id && f.hasBidOnCurrentLot)
            ? 'Outbid'
            : 'Live';
  const clockSubtitle = isLotResolved
    ? currentLot?.status === 'SOLD'
      ? 'Sold • Frozen'
      : 'Unsold • Frozen'
    : phase === 'INTRO'
      ? 'Starting'
      : paused
        ? 'Frozen'
        : 'Resets to 15s';
  const clockProgress =
    phase === 'BIDDING'
      ? (seconds / 15) * 100
      : phase === 'INTRO'
        ? 100
        : isLotResolved
          ? 0
          : paused
            ? (seconds / 15) * 100
            : 0;
  const currentPriceCrores =
    session?.currentBidCrores ?? currentLot?.basePriceCrores ?? 0;
  const nextBidCrores = session?.nextBidCrores ?? currentLot?.basePriceCrores ?? 0;
  const incLakhs = session?.incrementLakhs ?? 0;

  const bar = (name, value, max) => (
    <div className="mx-bar">
      <p>
        {name}
        <b>{`${value} / ${max}`}</b>
      </p>
      <i>
        <u style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
      </i>
    </div>
  );

  const line = (name, value) => (
    <p className="mx-line">
      {name}
      <b>{value}</b>
    </p>
  );

  if (phase === 'COMPLETED') {
    return (
      <div className="aa-live-auction">
        <div className="bx bx-left">
          <h1 className="font-display">Auction Completed</h1>
          <p>
            {(myFranchise?.squadCount ?? 0) >= 15
              ? 'Opening Playing XI selection...'
              : 'Opening finalized teams...'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="aa-live-auction">
      <div className={`bx ${phase === 'BIDDING' && seconds <= 5 ? 'urgent' : ''}`}>
        <header className="mx-head">
          <img
            src="/images/aa11-logo.png"
            alt="Auction Arena XI Logo"
            className="mx-logo"
          />
          <div className="mx-title">
            <h1 className="mx-brand-name">AUCTION ARENA XI</h1>
            <small>{`${isHost ? 'Host arena' : 'Participant arena'} • Private room #${roomLabel} • ${session?.currentCategoryLabel || 'Marquee'}`}</small>
          </div>
          <nav>
            <span className="mx-hbtn host">{`⛨ Host @${hostHandle}`}</span>
            {isHost ? (
              <button
                type="button"
                className="mx-hbtn hp-open"
                onClick={() => {
                  setOverlay(false);
                  setPoolOpen(false);
                  setPickedPoolLotId(null);
                  setHostOpen((prev) => !prev);
                }}
              >
                ⚙ Host controls
              </button>
            ) : (
              <button
                type="button"
                className="mx-hbtn"
                disabled={
                  Boolean(busyAction) ||
                  Boolean(session?.hostTransferVote?.active) ||
                  hostCooldownSec > 0
                }
                title="Request a 30s majority vote to transfer host if the host is AFK"
                onClick={handleRequestHostTransferClick}
              >
                {session?.hostTransferVote?.active
                  ? 'Host vote active...'
                  : hostCooldownSec > 0
                    ? `Transfer vote (${hostCooldownSec}s)`
                    : '⇄ Request Host Transfer'}
              </button>
            )}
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
              className="mx-hbtn cyan"
              disabled={phase === 'POOL_PREVIEW'}
              onClick={() => {
                setHostOpen(false);
                setOverlay(false);
                setPickedPoolLotId(null);
                setPoolOpen((prev) => !prev);
              }}
            >
              {`☰ Pool (${(categoryPool || []).length})`}
            </button>
            <button
              type="button"
              className="mx-hbtn"
              onClick={() => {
                setHostOpen(false);
                setPoolOpen(false);
                setPickedPoolLotId(null);
                setOverlay(true);
              }}
            >
              {`Squad ${myFranchise?.squadCount ?? 0}/20`}
            </button>
            <button
              type="button"
              className="mx-hbtn red"
              onClick={() => {
                setModalError('');
                ask('leave');
              }}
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
              <PlayerCard player={player} />
            </div>
            {phase === 'HAMMER' ? <Gavel /> : null}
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
                  strokeDasharray={`${clockProgress} 100`}
                />
              </svg>
              <div>
                <strong key={seconds} className="font-display">
                  {`00:${String(seconds).padStart(2, '0')}s`}
                </strong>
                <small>{clockSubtitle}</small>
              </div>
            </div>
            {stateLabel !== 'Live' ? (
              <span
                className={`bx-state ${stateLabel.split(' ')[0].toLowerCase()}`}
                role="status"
              >
                {stateLabel}
              </span>
            ) : null}
            <h2>{session?.currentBidCrores != null ? 'Current highest bid' : 'Starting price'}</h2>
            <div key={session?.version ?? 0} className="mx-price font-display">
              {`${formatMoneyCr(currentPriceCrores)} CR`}
            </div>
            <div
              key={`lead-${session?.version ?? 0}`}
              className="mx-leader"
              style={{ '--team': leader?.teamColour ?? '#3a5472' }}
            >
              <strong className="font-display">{leader?.abbreviation ?? '?'}</strong>
              <div>
                <b>{leader?.teamName ?? 'No bids yet'}</b>
                <small>
                  {leader ? `@${leader.username}` : 'Be the first to bid'}
                </small>
              </div>
              {leader ? <em>Highest bid</em> : null}
            </div>
          </section>

          <aside className="mx-mine">
            <div className="mx-minehead">
              <strong
                className="font-display"
                style={
                  myFranchise?.teamColour
                    ? { color: myFranchise.teamColour }
                    : undefined
                }
              >
                {myFranchise?.abbreviation || 'XI'}
              </strong>
              <div>
                <small>My franchise</small>
                <h3 className="font-display">{myFranchise?.teamName || 'My Franchise'}</h3>
                <small>{done ? '(You) • Done with category' : '(You)'}</small>
              </div>
            </div>
            <div className="mx-body">
              {line('Total purse', `${formatMoneyCr(myFranchise?.initialPurseCrores ?? 120)} CR`)}
              {line('Spent', `${formatMoneyCr(myFranchise?.spentCrores ?? 0)} CR`)}
              <div className="mx-remain">
                <small>Remaining purse</small>
                <strong className="font-display">
                  {`${formatMoneyCr(myFranchise?.remainingPurseCrores ?? 120)} CR`}
                </strong>
              </div>
              {bar('Squad', myFranchise?.squadCount ?? 0, 20)}
              {bar('Overseas', myFranchise?.overseasCount ?? 0, 8)}
              <button
                type="button"
                className="mx-view"
                onClick={() => {
                  setHostOpen(false);
                  setOverlay(true);
                }}
              >
                {`My Squad (${myFranchise?.squadCount ?? 0}) →`}
              </button>
            </div>
            <div className="deck">
              <button
                type="button"
                className="mx-go font-display"
                onClick={handleBidClick}
                disabled={!myFranchise?.canBid || Boolean(busyAction)}
              >
                <span>{mine ? 'You are leading' : 'Place bid'}</span>
                {!mine ? (
                  <strong>{`${formatMoneyCr(nextBidCrores)} Cr`}</strong>
                ) : null}
                {incLakhs > 0 && !mine ? <em>{`+${incLakhs}L`}</em> : null}
              </button>
              <div className="deck-row deck-row-single">
                <button
                  type="button"
                  className={`deck-done ${done ? 'on' : ''}`}
                  onClick={handleSkipVoteClick}
                  disabled={Boolean(busyAction) || categorySkipped}
                  title={
                    categorySkipped
                      ? 'Category skipped — finishing the current player'
                      : undefined
                  }
                >
                  {categorySkipped
                    ? '⏭ Category skipped'
                    : done
                      ? isHost
                        ? '✓ Category done — Undo'
                        : '✓ Category done — Undo to bid'
                      : 'Done with category'}
                </button>
              </div>
              <button
                type="button"
                className={`deck-out-danger ${withdrawn ? 'is-out' : ''}`}
                onClick={() => {
                  setModalError('');
                  ask('withdraw');
                }}
                disabled={
                  withdrawn ||
                  mine ||
                  (!isHost && !myFranchise?.canBid) ||
                  phase !== 'BIDDING' ||
                  paused ||
                  Boolean(busyAction)
                }
                title={
                  withdrawn
                    ? 'You are withdrawn from this player'
                    : !isHost && !mine && !myFranchise?.canBid && phase === 'BIDDING'
                      ? why || 'You cannot bid on this player'
                      : 'Withdraw from bidding on this player'
                }
              >
                {withdrawn
                  ? '✕ Withdrawn'
                  : !isHost && !mine && !myFranchise?.canBid && phase === 'BIDDING' && !paused
                    ? '✕ Auto-withdrawn'
                    : '✕ Withdraw'}
              </button>
              {actionError ? <p className="bx-err">{actionError}</p> : null}
              <p className="mx-note">
                {categorySkipped
                  ? 'Category skipped — finishing current player.'
                  : done
                    ? isHost
                      ? 'Marked Done. Click Withdraw for unsold, or Skip Category when all are done.'
                      : 'Auto-withdrawn for this category. Click button above to undo & bid.'
                    : why ||
                      (isHost
                        ? '“Done” signals ready to skip. You still use Withdraw for each player.'
                        : '“Done” auto-withdraws you for this category until undone.')}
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
                disabled={rivals.length <= 4}
                aria-label="Previous franchises"
              >
                ‹
              </button>
              <div ref={teamsRowRef} className="mx-teams">
                {rivalCards.length > 0 ? (
                  rivalCards.map((f) => (
                    <div
                      key={f.id}
                      className={`${f.isLeading ? 'lead' : ''} ${f.isDoneWithCategory ? 'skipping' : ''}`}
                      style={{ '--team': f.teamColour }}
                    >
                      <strong className="font-display">{f.abbreviation}</strong>
                      <span className="font-display">{`${f.abbreviation} • ${f.teamName}`}</span>
                      <small>{`@${f.username}`}</small>
                      <b>
                        {'Purse: '}
                        <i>{`${formatMoneyCr(f.remainingPurseCrores)} CR`}</i>
                      </b>
                      {f.isDoneWithCategory ? <mark>⏭ Wants skip</mark> : null}
                      <em>
                        {f.isLeading
                          ? 'Leading'
                          : f.isWithdrawn
                            ? 'Withdrawn'
                            : f.hasBidOnCurrentLot
                              ? 'Bidding'
                              : 'Waiting'}
                      </em>
                    </div>
                  ))
                ) : (
                  <div style={{ '--team': '#3a5472', gridColumn: '1 / -1' }}>
                    <strong className="font-display">—</strong>
                    <span className="font-display">Waiting for franchises</span>
                    <small>Room #{roomLabel}</small>
                  </div>
                )}
              </div>
              <button
                type="button"
                className="mx-arrow"
                onClick={() => slideTeams(1)}
                disabled={rivals.length <= 4}
                aria-label="Next franchises"
              >
                ›
              </button>
            </div>
          </section>
          <section className="mx-feed">
            <h4>
              Live bidding feed
              <em>{paused ? '❚❚ Paused' : '● Live'}</em>
            </h4>
            {(feed || []).slice(0, 4).map((item) => (
              <p key={item.id}>{item.text}</p>
            ))}
          </section>
        </footer>

        <div className="bx-toasts" aria-live="polite">
          {(feed || []).slice(0, 2).map((t) => (
            <div
              key={t.id}
              style={{
                '--team': t.teamColor || '#f4ca78',
              }}
            >
              {t.text}
            </div>
          ))}
        </div>

        {poolOpen && phase !== 'POOL_PREVIEW' ? (
          <CategoryPoolDrawer
            currentCategoryKey={session?.currentCategory}
            categoryLabel={session?.currentCategoryLabel || 'Marquee'}
            categoryCounts={categoryCounts || []}
            pool={categoryPool || []}
            pickedLotId={pickedPoolLotId}
            onPick={setPickedPoolLotId}
            onClose={() => {
              setPoolOpen(false);
              setPickedPoolLotId(null);
            }}
          />
        ) : null}

        {phase === 'POOL_PREVIEW' ? (
          <CategoryPoolOverlay
            categoryLabel={session?.currentCategoryLabel || 'Marquee'}
            pool={categoryPool || []}
            secondsLeft={poolSeconds}
          />
        ) : null}

        {overlay ? (
          <SquadDrawer
            myFranchise={myFranchise}
            squad={mySquad}
            session={session}
            currentLot={currentLot}
            seconds={seconds}
            ownerHandle={myFranchise?.username}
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
            session={session}
            franchises={franchises || []}
            seconds={seconds}
            busyAction={busyAction}
            onPause={handlePauseClick}
            onResume={handleResumeClick}
            askHost={askHost}
            closeHost={() => setHostOpen(false)}
          />
        ) : null}

        {isHost && hostAsk ? (
          <div className="bx-modal">
            <div role="alertdialog">
              <p>{hostAsk.text}</p>
              {modalError ? <p className="bx-err">{modalError}</p> : null}
              <div className="bx-row">
                <button
                  type="button"
                  className="bx-btn"
                  disabled={Boolean(busyAction)}
                  onClick={() => {
                    setModalError('');
                    setHostAsk(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="bx-btn danger"
                  disabled={Boolean(busyAction)}
                  onClick={confirmHostAction}
                >
                  {busyAction ? 'Working...' : hostAsk.yes}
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
                  ? isHost
                    ? 'Leave this live auction? Host controls will automatically transfer to the next active owner so everyone else can keep playing.'
                    : 'Leave this auction room? If you hold the highest bid, it stays standing unless outbid.'
                  : `Withdraw from ${player?.lastName || player?.fullName || 'this player'}? You can't bid on this player again.`}
              </p>
              {modalError ? <p className="bx-err">{modalError}</p> : null}
              <div className="bx-row">
                <button
                  type="button"
                  className="bx-btn"
                  disabled={Boolean(busyAction)}
                  onClick={() => {
                    setModalError('');
                    ask(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="bx-btn danger"
                  disabled={Boolean(busyAction)}
                  onClick={acceptConfirmModal}
                >
                  {busyAction
                    ? 'Working...'
                    : confirm === 'leave'
                      ? 'Leave room'
                      : 'Withdraw'}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {session?.closeVote?.active ? (
          <div className="bx-modal">
            <div role="alertdialog" aria-modal="true">
              <p style={{ fontWeight: 700, color: '#fde68a', marginBottom: 6 }}>
                {`Close Room Vote • ${voteSeconds}s left`}
              </p>
              <p style={{ fontSize: 13.5, marginBottom: 10 }}>
                {`${session.closeVote.yesCount}/${session.closeVote.totalEligible} owners voted YES (need ${session.closeVote.requiredYesCount} for majority).`}
              </p>
              {voteError ? <p className="bx-err">{voteError}</p> : null}
              <div className="bx-row">
                <button
                  type="button"
                  className="bx-btn"
                  disabled={Boolean(busyAction) || session.closeVote.myVote === 'NO'}
                  onClick={() => handleCastCloseVoteClick(false)}
                >
                  {session.closeVote.myVote === 'NO' ? 'Voted NO ✓' : 'Keep Playing (NO)'}
                </button>
                <button
                  type="button"
                  className="bx-btn danger"
                  disabled={Boolean(busyAction) || session.closeVote.myVote === 'YES'}
                  onClick={() => handleCastCloseVoteClick(true)}
                >
                  {session.closeVote.myVote === 'YES' ? 'Voted YES ✓' : 'Close Room (YES)'}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {session?.hostTransferVote?.active ? (
          <div className="bx-modal">
            <div role="alertdialog" aria-modal="true">
              <p style={{ fontWeight: 700, color: '#7dd3fc', marginBottom: 6 }}>
                {`Host Transfer Vote • ${hostVoteSeconds}s left`}
              </p>
              {session.hostTransferVote.isCurrentHost || isHost ? (
                <>
                  <p style={{ fontSize: 13.5, marginBottom: 10 }}>
                    {`Players requested to transfer host to @${session.hostTransferVote.targetUsername} (${session.hostTransferVote.yesCount}/${session.hostTransferVote.totalEligible} YES so far). Click below to confirm you are active and cancel the vote.`}
                  </p>
                  {hostVoteError ? <p className="bx-err">{hostVoteError}</p> : null}
                  <div className="bx-row">
                    <button
                      type="button"
                      className="bx-btn"
                      disabled={Boolean(busyAction)}
                      onClick={handleConfirmHostHereClick}
                      style={{
                        background: '#0ea5e9',
                        color: '#04101c',
                        fontWeight: 800,
                        width: '100%',
                      }}
                    >
                      {busyAction === 'hostImHere' ? 'Confirming...' : "I'm Here"}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p style={{ fontSize: 13.5, marginBottom: 10 }}>
                    {`Transfer host to ${session.hostTransferVote.targetTeamName} (@${session.hostTransferVote.targetUsername})? ${session.hostTransferVote.yesCount}/${session.hostTransferVote.totalEligible} non-host owners voted YES (decision after 30s, unless host clicks "I'm Here").`}
                  </p>
                  {hostVoteError ? <p className="bx-err">{hostVoteError}</p> : null}
                  <div className="bx-row">
                    <button
                      type="button"
                      className="bx-btn"
                      disabled={Boolean(busyAction) || session.hostTransferVote.myVote === 'NO'}
                      onClick={() => handleCastHostTransferVoteClick(false)}
                    >
                      {session.hostTransferVote.myVote === 'NO' ? 'Voted NO ✓' : 'Keep Host (NO)'}
                    </button>
                    <button
                      type="button"
                      className="bx-btn danger"
                      disabled={Boolean(busyAction) || session.hostTransferVote.myVote === 'YES'}
                      onClick={() => handleCastHostTransferVoteClick(true)}
                    >
                      {session.hostTransferVote.myVote === 'YES' ? 'Voted YES ✓' : 'Transfer Host (YES)'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : null}

        {noticeMessage ? (
          <div
            role="status"
            style={{
              position: 'fixed',
              bottom: 18,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 80,
              padding: '8px 16px',
              borderRadius: 8,
              background: '#0d1524',
              border: '1px solid rgba(251,191,36,0.6)',
              color: '#fde68a',
              fontSize: 12.5,
              fontWeight: 600,
              boxShadow: '0 10px 28px rgba(0,0,0,0.65)',
            }}
          >
            {noticeMessage}
          </div>
        ) : null}

        {phase === 'REVEAL' ? <Reveal key={`reveal-${currentLot?.id}`} lot={currentLot} /> : null}

        {phase === 'INTRO' ? (
          <Entrance
            key={`intro-${currentLot?.id}`}
            ref={introRef}
            cardRef={introCardRef}
            player={player}
          />
        ) : null}
      </div>
    </div>
  );
}
