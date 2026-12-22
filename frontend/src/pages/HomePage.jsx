import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AI_METRICS,
  COMPETITIVE_PILLARS,
  FEATURES,
  FOOTER_INFO_ITEMS,
  FRANCHISE_TEAMS,
  HOW_IT_WORKS_STEPS,
  LOTS,
  YOUR_STARTING_PURSE,
} from '../data/homepageData';
import { useHomepageMotion } from '../hooks/useHomepageMotion';

function triggerBidFlash(element) {
  if (!element) return;
  element.classList.remove('bid-flash');
  void element.offsetWidth;
  element.classList.add('bid-flash');
}

function HomePage() {
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const currentBidRef = useRef(null);
  const bidBtnRef = useRef(null);
  const tabRefs = useRef([]);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentLotIndex, setCurrentLotIndex] = useState(0);
  const [currentBid, setCurrentBid] = useState(LOTS[0].bid);
  const [highestTeamCode, setHighestTeamCode] = useState(LOTS[0].teamCode);
  const [timerLabel, setTimerLabel] = useState('09s');
  const [statusMsg, setStatusMsg] = useState('Click BID to test live increment');
  const [isWithdrawn, setIsWithdrawn] = useState(false);
  const [infoModalKey, setInfoModalKey] = useState(null);

  useHomepageMotion(rootRef);

  useEffect(() => {
    if (!infoModalKey) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setInfoModalKey(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [infoModalKey]);

  const activeLot = LOTS[currentLotIndex];
  const highestFranchise = FRANCHISE_TEAMS.find((team) => team.code === highestTeamCode);
  const highestTeamLabel = highestFranchise ? highestFranchise.fullName : activeLot.team;
  const nextBidAmount = +(currentBid + 0.5).toFixed(2);
  const isYouLeading = highestTeamCode === 'APX';
  const committedBid = isYouLeading ? currentBid : 0;
  const yourPurseRemaining = Math.max(0, +(YOUR_STARTING_PURSE - committedBid).toFixed(2));
  const cannotAffordNextBid = nextBidAmount > YOUR_STARTING_PURSE;
  const isBidDisabled = isWithdrawn || cannotAffordNextBid;

  const resetLotState = (index, message = 'Click BID to test live increment') => {
    const lot = LOTS[index];
    setCurrentLotIndex(index);
    setCurrentBid(lot.bid);
    setHighestTeamCode(lot.teamCode);
    setTimerLabel('09s');
    setStatusMsg(message);
    setIsWithdrawn(false);
  };

  const handleSelectLot = (index) => {
    resetLotState(index);
  };

  const handleTabKeyDown = (e, index) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (index + delta + LOTS.length) % LOTS.length;
    handleSelectLot(nextIndex);
    tabRefs.current[nextIndex]?.focus();
  };

  const handlePlaceBid = () => {
    if (isBidDisabled) return;
    setCurrentBid(nextBidAmount);
    setHighestTeamCode('APX');
    setTimerLabel('15s');
    setStatusMsg('Bid placed! Timer reset to 15s.');
    triggerBidFlash(currentBidRef.current);
    triggerBidFlash(bidBtnRef.current);
  };

  const handleWithdraw = () => {
    if (isWithdrawn) return;
    if (isYouLeading) {
      // Revert leader back to the lot's prior franchise so you are never both leading and withdrawn.
      setCurrentBid(activeLot.bid);
      setHighestTeamCode(activeLot.teamCode);
      setTimerLabel('09s');
    }
    setStatusMsg(`Withdrawn from Lot #${activeLot.lotNumber}`);
    setIsWithdrawn(true);
  };

  const handleReenterLot = () => {
    setIsWithdrawn(false);
    setStatusMsg(`Back in contention for Lot #${activeLot.lotNumber}`);
  };

  const activeInfoModal = infoModalKey ? FOOTER_INFO_ITEMS[infoModalKey] : null;

  return (
    <div ref={rootRef} className="min-h-screen flex flex-col overflow-x-clip">
      {/* A. Navigation Bar */}
      <header className="sticky top-0 z-50 bg-surface-container-lowest/85 backdrop-blur-md border-b border-outline-variant/40">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin h-16 py-2.5 flex items-center justify-between gap-gutter-md">
          <a href="#hero" className="flex items-center gap-3 shrink-0 group">
            <img
              src="/images/aa11-logo.png"
              alt="Auction Arena XI Logo"
              className="w-10 h-10 rounded-DEFAULT object-contain bg-surface-container-low border border-secondary/30 p-0.5 transition-transform duration-state-change group-hover:scale-105"
            />
            <div className="flex flex-col">
              <span className="font-headline text-title-lg text-on-surface tracking-tight leading-none">
                AUCTION ARENA XI
              </span>
              <span className="font-body text-label-sm text-secondary uppercase tracking-wider">
                Cricket Auction Strategy
              </span>
            </div>
          </a>

          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-gutter-xl">
            <Link
              to="/#hero"
              className="nav-link-underline font-body text-label-lg text-on-surface hover:text-primary transition-colors duration-state-change"
            >
              Home
            </Link>
            <Link
              to="/#how-it-works"
              className="nav-link-underline font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change"
            >
              How It Works
            </Link>
            <Link
              to="/#features"
              className="nav-link-underline font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change"
            >
              Features
            </Link>
            <Link
              to="/#about"
              className="nav-link-underline font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change"
            >
              About
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-gutter-sm shrink-0">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="btn-gaming btn-gaming-outline inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-DEFAULT text-on-surface font-body text-label-lg"
            >
              <span className="relative z-10">Login</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="btn-gaming btn-gaming-primary magnetic-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-DEFAULT text-on-primary-container font-body text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="relative z-10">Sign Up</span>
            </button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            id="mobile-menu-btn"
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen ? 'true' : 'false'}
            aria-controls="mobile-menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-surface-container-high border border-outline-variant text-on-surface transition-colors duration-state-change hover:text-primary cursor-pointer"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>

        {/* Mobile Drawer */}
        <div
          id="mobile-menu"
          className={`${mobileMenuOpen ? 'block' : 'hidden'} lg:hidden bg-surface-container-low border-t border-outline-variant/40 px-gutter-md py-gutter-md`}
        >
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-gutter-sm">
            <Link
              to="/#hero"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 font-body text-label-lg text-on-surface hover:text-primary"
            >
              Home
            </Link>
            <Link
              to="/#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 font-body text-label-lg text-on-surface-variant hover:text-primary"
            >
              How It Works
            </Link>
            <Link
              to="/#features"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 font-body text-label-lg text-on-surface-variant hover:text-primary"
            >
              Features
            </Link>
            <Link
              to="/#about"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 font-body text-label-lg text-on-surface-variant hover:text-primary"
            >
              About
            </Link>
            <div className="pt-gutter-sm mt-gutter-xs border-t border-outline-variant/40 flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="btn-gaming btn-gaming-outline flex-1 py-2.5 rounded-DEFAULT text-on-surface font-body text-label-lg"
              >
                <span className="relative z-10">Login</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="btn-gaming btn-gaming-primary flex-1 py-2.5 rounded-DEFAULT text-on-primary-container font-body text-label-lg"
              >
                <span className="relative z-10">Sign Up</span>
              </button>
            </div>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* B. Hero Section */}
        <section
          id="hero"
          className="relative overflow-hidden bg-surface-dim border-b border-primary/35 lg:min-h-[calc(100svh-4rem)] flex items-center scroll-mt-16"
        >
          {/* Stadium Backdrop & Broadcast Floodlight Glow */}
          <div className="absolute inset-0 pointer-events-none">
            <img
              src="/images/hero_stadium_night.jpg"
              alt="Floodlit cricket stadium at night"
              className="w-full h-full object-cover opacity-90 brightness-125 contrast-110 animate-floodlight"
            />
            <div className="absolute inset-0 stadium-hero-scrim" />
          </div>

          <div className="relative w-full max-w-7xl mx-auto px-gutter-md md:px-page-margin py-8 md:py-10 lg:py-6 xl:py-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg xl:gap-gutter-xl items-center">
              {/* Left Column: Copy & CTAs */}
              <div className="lg:col-span-6 flex flex-col gap-4 xl:gap-5">
                <div className="inline-flex items-center gap-gutter-sm self-start px-3.5 py-1.5 rounded-full bg-surface-container/85 backdrop-blur-sm border border-secondary/50">
                  <span className="w-2 h-2 rounded-full bg-secondary" aria-hidden="true" />
                  <span className="font-body text-label-md text-secondary uppercase tracking-wider">
                    THE ULTIMATE CRICKET AUCTION EXPERIENCE
                  </span>
                </div>

                <h1 className="font-headline text-display-lg-mobile md:text-[46px] md:leading-[50px] xl:text-display-lg text-on-surface uppercase text-balance tracking-tight">
                  BUILD YOUR FRANCHISE. OWN THE ARENA.
                </h1>

                <p className="font-body text-[15px] leading-[23px] xl:text-body-lg text-on-surface max-w-prose text-pretty">
                  Experience the thrill of a live cricket auction. Create your franchise, outbid your rivals, build your dream squad and prove you have what it takes to create the ultimate Playing XI.
                </p>

                <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
                  <a
                    href="#auction-preview"
                    className="btn-gaming btn-gaming-primary magnetic-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 xl:py-3.5 rounded-DEFAULT text-on-primary-container font-body text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="material-symbols-outlined text-title-md btn-icon-anim relative z-10" aria-hidden="true">
                      gavel
                    </span>
                    <span className="relative z-10">Create Your Auction Room</span>
                  </a>

                  <a
                    href="#how-it-works"
                    className="btn-gaming btn-gaming-outline magnetic-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 xl:py-3.5 rounded-DEFAULT text-on-surface font-body text-label-lg"
                  >
                    <span className="relative z-10">Explore How It Works</span>
                  </a>
                </div>

                {/* Key Platform Metrics Bar */}
                <div className="grid grid-cols-3 gap-gutter-md pt-4 mt-1 xl:pt-5 xl:mt-2 border-t border-outline-variant/60">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-mono text-title-lg text-secondary tabular-nums whitespace-nowrap">₹120 Cr</span>
                    <span className="font-body text-label-sm text-on-surface">Virtual Franchise Purse</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-mono text-title-lg text-primary tabular-nums whitespace-nowrap">~400</span>
                    <span className="font-body text-label-sm text-on-surface">Curated Player Pool</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-mono text-title-lg text-on-surface tabular-nums whitespace-nowrap">Real-Time</span>
                    <span className="font-body text-label-sm text-on-surface">Multiplayer Bidding</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Interactive-feel Auction Composition */}
              <div className="lg:col-span-6 relative">
                <div className="card-3d relative bg-surface-container-low/70 backdrop-blur-md border border-primary/45 rounded-xl p-4 xl:p-5">
                  {/* Live Arena Header */}
                  <div className="flex items-center justify-between gap-gutter-sm pb-3 border-b border-outline-variant/50">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="w-2.5 h-2.5 rounded-full bg-success" aria-hidden="true" />
                      <span className="font-mono text-mono-sm text-on-surface uppercase tracking-wider">
                        ARENA ROOM #AX-409
                      </span>
                    </div>
                    <span className="card-3d-pop inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-lowest/90 text-secondary border border-secondary/55 font-mono text-label-sm tabular-nums whitespace-nowrap">
                      <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                        timer
                      </span>
                      08s LEFT
                    </span>
                  </div>

                  {/* Central Composition: Player Cards + Auction Hammer Telemetry */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 xl:gap-gutter-md pt-3.5 xl:pt-4 pb-1">
                    {/* Floating Card 1 (float wrapper separated from card-3d so tilt + float both work) */}
                    <div className="animate-float-slow">
                      <article className="card-3d bg-surface-container rounded-lg border border-primary/50 p-3 xl:p-3.5 flex flex-col gap-2.5">
                        <div className="card-3d-pop flex items-center justify-between gap-gutter-xs">
                          <span className="px-2 py-0.5 rounded-sm bg-surface-container-lowest text-primary border border-primary/50 font-mono text-label-sm">
                            ALL-ROUNDER
                          </span>
                          <span className="font-mono text-label-sm text-on-surface-variant">IND</span>
                        </div>
                        <div className="h-[230px] sm:h-[250px] xl:h-[290px] w-full rounded-DEFAULT overflow-hidden bg-surface-container-lowest border border-outline-variant/40">
                          <img
                            src="/images/player_arjun_verma.jpg"
                            alt="Arjun Verma"
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                        <div className="card-3d-pop flex flex-col gap-0.5">
                          <p className="font-title text-title-md text-on-surface">Arjun Verma</p>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-body text-label-sm text-on-surface-variant">Current Bid</span>
                            <span className="font-mono text-title-lg text-secondary tabular-nums whitespace-nowrap">
                              ₹14.50 Cr
                            </span>
                          </div>
                        </div>
                      </article>
                    </div>

                    {/* Floating Card 2 + Hammer Telemetry */}
                    <div className="flex flex-col justify-between gap-3 xl:gap-gutter-md">
                      <div className="animate-float-reverse">
                        <article className="card-3d bg-surface-container rounded-lg border border-outline-variant/70 p-3 xl:p-3.5 flex items-center gap-3">
                          <img
                            src="/images/player_liam_thorne.jpg"
                            alt="Liam Thorne"
                            className="w-16 h-20 rounded-DEFAULT object-cover object-top shrink-0 border border-outline-variant/40"
                          />
                          <div className="card-3d-pop flex flex-col gap-0.5 min-w-0">
                            <span className="font-mono text-label-sm text-primary whitespace-nowrap">
                              FAST BOWLER · AUS
                            </span>
                            <p className="font-title text-title-md text-on-surface">Liam Thorne</p>
                            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                              Up Next · <span className="whitespace-nowrap">Base ₹2.00 Cr</span>
                            </span>
                          </div>
                        </article>
                      </div>

                      {/* Auction Gavel & Highest Bidder Box */}
                      <div className="card-3d card-3d-gold bg-surface-container-high rounded-lg border border-secondary/50 p-3 xl:p-3.5 flex flex-col gap-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="card-3d-pop w-9 h-9 rounded-DEFAULT bg-secondary/20 border border-secondary/50 flex items-center justify-center text-secondary shrink-0">
                              <span className="material-symbols-outlined" aria-hidden="true">
                                gavel
                              </span>
                            </div>
                            <div className="min-w-0">
                              <div className="font-body text-label-sm text-on-surface-variant">Highest Bidder</div>
                              <div className="font-title text-title-md text-on-surface truncate">Vanguard Capitals</div>
                            </div>
                          </div>
                          <span className="card-3d-pop px-2.5 py-1 rounded-full bg-secondary text-on-secondary font-body text-label-sm shrink-0">
                            LEADING
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-surface-container-lowest overflow-hidden">
                          <div className="h-full w-3/4 bg-primary-container rounded-full" />
                        </div>
                        <div className="flex items-center justify-between gap-2 text-label-sm text-on-surface-variant font-mono tabular-nums">
                          <span className="whitespace-nowrap">Purse: ₹74.50 Cr</span>
                          <span className="whitespace-nowrap">Squad: 11/20</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* C. How It Works Section */}
        <section id="how-it-works" className="reveal-section arena-section-glow py-20 md:py-24 border-b border-outline-variant/40 scroll-mt-16">
          <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-12">
              <div className="flex flex-col gap-gutter-sm max-w-2xl">
                <span className="font-body text-label-md text-primary uppercase tracking-wider">
                  FROM LOBBY TO PLAYING XI
                </span>
                <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface uppercase">
                  HOW AUCTION ARENA XI WORKS
                </h2>
              </div>
              <p className="font-body text-body-md text-on-surface-variant max-w-md">
                Four structured phases take you from a private room invite to a live tactical auction showdown.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
              {HOW_IT_WORKS_STEPS.map((step) => (
                <article
                  key={step.number}
                  className={`card-3d ${step.gold ? 'card-3d-gold hover:border-secondary/60' : 'hover:border-primary/60'} reveal-card h-full bg-surface-container rounded-lg border border-outline-variant/70 p-gutter-lg flex flex-col justify-between gap-gutter-lg`}
                >
                  <div className="flex flex-col gap-gutter-md">
                    <div className="flex items-center justify-between">
                      <span
                        className={`card-3d-pop font-mono text-title-lg tabular-nums ${step.gold ? 'text-secondary' : 'text-primary'}`}
                      >
                        {step.number}
                      </span>
                      <div
                        className={`card-3d-pop w-10 h-10 rounded-DEFAULT flex items-center justify-center ${
                          step.gold
                            ? 'bg-secondary/20 border border-secondary/40 text-secondary'
                            : 'bg-primary-container/20 border border-primary/40 text-primary'
                        }`}
                      >
                        <span className="material-symbols-outlined" aria-hidden="true">
                          {step.icon}
                        </span>
                      </div>
                    </div>
                    <h3 className="font-headline text-title-lg text-on-surface uppercase tracking-wide">
                      {step.title}
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">{step.description}</p>
                  </div>
                  <div
                    className={`pt-gutter-sm border-t border-outline-variant/40 font-mono text-label-sm ${
                      step.gold ? 'text-secondary/90' : 'text-primary/90'
                    }`}
                  >
                    {step.tag}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* D. Feature Highlights */}
        <section id="features" className="reveal-section py-20 md:py-24 bg-surface-container-low border-b border-outline-variant/40 scroll-mt-16">
          <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin">
            <div className="flex flex-col gap-gutter-sm max-w-2xl mb-12">
              <span className="font-body text-label-md text-secondary uppercase tracking-wider">
                BUILT FOR STRATEGY
              </span>
              <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface uppercase">
                EVERY TOOL A FRANCHISE OWNER NEEDS
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
              {FEATURES.map((feature) => (
                <article
                  key={feature.title}
                  className={`card-3d ${feature.gold ? 'card-3d-gold hover:border-secondary/60' : 'hover:border-primary/60'} reveal-card h-full bg-surface-container rounded-lg border border-outline-variant/70 p-gutter-lg flex flex-col gap-gutter-sm`}
                >
                  <div
                    className={`card-3d-pop w-10 h-10 rounded-DEFAULT flex items-center justify-center mb-1 ${
                      feature.gold
                        ? 'bg-secondary/20 border border-secondary/35 text-secondary'
                        : 'bg-primary-container/20 border border-primary/35 text-primary'
                    }`}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">
                      {feature.icon}
                    </span>
                  </div>
                  <h3 className="font-title text-title-md text-on-surface">{feature.title}</h3>
                  <p className="font-body text-body-md text-on-surface-variant">{feature.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* E. Auction Experience Preview */}
        <section id="auction-preview" className="reveal-section arena-section-glow py-20 md:py-24 border-b border-outline-variant/40 scroll-mt-16">
          <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md mb-10">
              <div className="flex flex-col gap-gutter-sm max-w-2xl">
                <span className="font-body text-label-md text-primary uppercase tracking-wider">
                  LIVE CONSOLE PREVIEW
                </span>
                <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface uppercase">
                  INSIDE THE AUCTION FLOOR
                </h2>
              </div>

              {/* Interactive Lot Switcher */}
              <div
                role="tablist"
                aria-label="Preview auction lots"
                className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-DEFAULT bg-surface-container border border-outline-variant/70 self-start"
              >
                {LOTS.map((lot, index) => {
                  const isActive = lot.id === currentLotIndex;
                  return (
                    <button
                      key={lot.id}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      id={`lot-tab-${lot.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls="auction-console-panel"
                      tabIndex={isActive ? 0 : -1}
                      onClick={() => handleSelectLot(lot.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                      className={`lot-tab btn-gaming px-3 py-1.5 rounded-sm font-body text-label-md whitespace-nowrap ${
                        isActive
                          ? 'btn-gaming-primary text-on-primary-container'
                          : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
                      }`}
                    >
                      {lot.tabLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Realistic Auction Interface Frame (outer frame has no card-3d to avoid nested double tilt) */}
            <div
              id="auction-console-panel"
              role="tabpanel"
              aria-labelledby={`lot-tab-${currentLotIndex}`}
              className="bg-surface-container-low/95 rounded-xl border border-primary/35 overflow-hidden shadow-[0_18px_36px_-12px_rgba(0,0,0,0.82)]"
            >
              {/* Console Top Bar */}
              <div className="bg-surface-container px-gutter-lg py-3 border-b border-outline-variant/50 flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex flex-wrap items-center gap-gutter-md">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success/15 text-success border border-success/40 font-mono text-label-sm">
                    <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
                    LIVE LOT
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    MARQUEE SET 1 · PRIVATE ROOM: CHAMPIONS_XI
                  </span>
                </div>
                <div className="flex items-center gap-gutter-sm font-mono text-mono-sm text-secondary tabular-nums whitespace-nowrap">
                  <span>YOUR PURSE: ₹{yourPurseRemaining.toFixed(2)} Cr</span>
                </div>
              </div>

              {/* Main Console Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg p-gutter-lg">
                {/* Player Spotlight (Left 7 cols) */}
                <div className="lg:col-span-7 card-3d bg-surface-container rounded-lg border border-outline-variant/70 p-gutter-lg flex flex-col justify-between gap-gutter-lg">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-lg items-center">
                    <div className="sm:col-span-5">
                      <div className="aspect-[3/4] rounded-lg overflow-hidden bg-surface-container-lowest border border-primary/35">
                        <img
                          id="preview-player-img"
                          src={activeLot.img}
                          alt={activeLot.name}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                    </div>
                    <div className="sm:col-span-7 flex flex-col gap-gutter-md">
                      <div className="card-3d-pop flex flex-wrap items-center gap-gutter-sm">
                        <span className="px-2.5 py-1 rounded-sm bg-primary-container/25 text-primary border border-primary/40 font-mono text-label-sm">
                          {activeLot.role}
                        </span>
                        <span className="px-2.5 py-1 rounded-sm bg-surface-container-high text-on-surface-variant font-mono text-label-sm">
                          {activeLot.nation}
                        </span>
                      </div>

                      <h3 className="font-headline text-headline-lg-mobile md:text-headline-md text-on-surface uppercase">
                        {activeLot.name}
                      </h3>

                      <div className="grid grid-cols-2 gap-gutter-md p-gutter-md rounded-DEFAULT bg-surface-container-low border border-outline-variant/50">
                        <div>
                          <div className="font-body text-label-sm text-on-surface-variant">Base Price</div>
                          <div className="font-mono text-[18px] sm:text-title-lg text-on-surface tabular-nums whitespace-nowrap">
                            {activeLot.base}
                          </div>
                        </div>
                        <div>
                          <div className="font-body text-label-sm text-on-surface-variant">Current Highest Bid</div>
                          <div
                            ref={currentBidRef}
                            className="font-mono text-[22px] sm:text-mono-lg text-secondary tabular-nums whitespace-nowrap"
                          >
                            ₹{currentBid.toFixed(2)} Cr
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-gutter-md p-3 rounded-DEFAULT bg-surface-container-high/80 border border-secondary/45">
                        <div className="flex items-center gap-gutter-sm min-w-0">
                          <span className="material-symbols-outlined text-secondary shrink-0" aria-hidden="true">
                            military_tech
                          </span>
                          <div className="min-w-0">
                            <div className="font-body text-label-sm text-on-surface-variant">
                              Highest Bidding Franchise
                            </div>
                            <div className="font-title text-title-md text-on-surface truncate">
                              {highestTeamLabel}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-body text-label-sm text-on-surface-variant">Timer</div>
                          <div className="font-mono text-title-lg text-primary tabular-nums whitespace-nowrap">
                            {timerLabel}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bidding Controls */}
                  <div className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-outline-variant/40">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
                      <button
                        ref={bidBtnRef}
                        type="button"
                        disabled={isBidDisabled}
                        onClick={handlePlaceBid}
                        className="btn-gaming btn-gaming-primary btn-bid-live magnetic-btn w-full sm:flex-1 inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-DEFAULT text-on-primary-container font-body text-label-lg whitespace-nowrap"
                      >
                        <span className="material-symbols-outlined text-title-md btn-icon-anim relative z-10" aria-hidden="true">
                          gavel
                        </span>
                        <span className="relative z-10">
                          {cannotAffordNextBid ? 'PURSE LIMIT REACHED' : `BID ₹${nextBidAmount.toFixed(2)} Cr`}
                        </span>
                      </button>

                      {isWithdrawn ? (
                        <button
                          type="button"
                          onClick={handleReenterLot}
                          className="btn-gaming btn-gaming-outline w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-DEFAULT text-on-surface font-body text-label-lg whitespace-nowrap"
                        >
                          <span className="relative z-10">RE-ENTER LOT</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleWithdraw}
                          className="btn-gaming btn-gaming-danger w-full sm:w-auto inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-DEFAULT text-white font-body text-label-lg whitespace-nowrap"
                        >
                          <span className="relative z-10">WITHDRAW</span>
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-label-sm text-on-surface-variant" role="status" aria-live="polite">
                        {statusMsg}
                      </span>
                      {(isWithdrawn || isYouLeading) && (
                        <button
                          type="button"
                          onClick={() => resetLotState(currentLotIndex, 'Demo reset — click BID to test again')}
                          className="font-mono text-label-sm text-primary hover:underline cursor-pointer"
                        >
                          Reset Demo
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Franchise Bidding Panel (Right 5 cols) */}
                <div className="lg:col-span-5 bg-surface-container rounded-lg border border-outline-variant/70 p-gutter-lg flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between border-b border-outline-variant/40 pb-gutter-sm">
                    <h3 className="font-title text-title-md text-on-surface">Franchise Bidding Panel</h3>
                    <span className="font-mono text-label-sm text-on-surface-variant whitespace-nowrap">
                      4 ACTIVE
                    </span>
                  </div>

                  <div className="flex flex-col gap-gutter-sm">
                    {FRANCHISE_TEAMS.map((team) => {
                      const isLeading = team.code === highestTeamCode;
                      const isTeamWithdrawn = team.isYou ? isWithdrawn : team.defaultWithdrawn;
                      const displayPurse = team.isYou ? yourPurseRemaining : team.purse;

                      let rowStatus = 'WATCHING';
                      let rowStatusClass = 'text-on-surface-variant';
                      let rowContainerClass =
                        'bg-surface-container-low border-outline-variant/50 hover:border-outline';

                      if (isTeamWithdrawn) {
                        rowStatus = 'WITHDRAWN';
                        rowStatusClass = 'text-error';
                        rowContainerClass = 'bg-surface-container-low border-outline-variant/40';
                      } else if (isLeading) {
                        rowStatus = team.isYou ? 'HIGHEST BIDDER' : 'LEADING BID';
                        rowStatusClass = 'text-secondary';
                        rowContainerClass =
                          'bg-surface-container-high border-secondary/60 hover:border-secondary';
                      } else if (team.isYou) {
                        rowStatus = 'IN CONTENTION';
                        rowStatusClass = 'text-primary';
                        rowContainerClass =
                          'bg-surface-container-low border-primary/50 hover:border-primary';
                      }

                      return (
                        <div
                          key={team.code}
                          className={`flex items-center justify-between gap-2 p-3 rounded-DEFAULT border transition-colors duration-state-change ${rowContainerClass}`}
                        >
                          <div className="flex items-center gap-gutter-sm min-w-0">
                            <span
                              className={`w-8 h-8 rounded-sm font-mono text-label-md flex items-center justify-center shrink-0 ${team.badgeClass}`}
                            >
                              {team.code}
                            </span>
                            <div className="min-w-0">
                              <div
                                className={`font-title text-label-lg truncate ${
                                  team.defaultWithdrawn ? 'text-on-surface-variant' : 'text-on-surface'
                                }`}
                              >
                                {team.name}
                              </div>
                              <div className={`font-mono text-label-sm ${rowStatusClass}`}>{rowStatus}</div>
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums shrink-0">
                            <div className="text-label-lg text-on-surface whitespace-nowrap">
                              ₹{displayPurse.toFixed(2)} Cr
                            </div>
                            <div className="text-label-sm text-on-surface-variant whitespace-nowrap">
                              {team.players} Players
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* F. Competitive Experience Section */}
        <section id="about" className="reveal-section py-20 md:py-24 bg-surface-container-low border-b border-outline-variant/40 scroll-mt-16">
          <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              {/* Left: Visual Strategy Telemetry Card */}
              <div className="lg:col-span-6 card-3d card-3d-gold reveal-card bg-surface-container rounded-xl border border-secondary/40 p-gutter-lg flex flex-col gap-gutter-lg">
                <div className="flex items-center justify-between border-b border-outline-variant/40 pb-gutter-md">
                  <div>
                    <span className="font-body text-label-sm text-secondary uppercase tracking-wider">
                      AI EVALUATION TELEMETRY
                    </span>
                    <h3 className="font-title text-title-lg text-on-surface">Apex Royals — Playing XI</h3>
                  </div>
                  <span className="card-3d-pop font-mono text-mono-lg text-success tabular-nums">94.2</span>
                </div>

                <div className="flex flex-col gap-gutter-md">
                  {AI_METRICS.map((metric) => (
                    <div key={metric.label} className="flex flex-col gap-1.5">
                      <div className="flex justify-between font-body text-label-md">
                        <span className="text-on-surface">{metric.label}</span>
                        <span className={`font-mono tabular-nums whitespace-nowrap ${metric.textClass}`}>
                          {metric.score}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-surface-container-lowest overflow-hidden">
                        <div className={`h-full ${metric.widthClass} ${metric.barClass} rounded-full`} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-md border-t border-outline-variant/40 text-center">
                  <div className="p-3 rounded-DEFAULT bg-surface-container-low border border-outline-variant/40">
                    <div className="font-mono text-title-md text-on-surface tabular-nums whitespace-nowrap">
                      ₹42.5 Cr
                    </div>
                    <div className="font-body text-label-sm text-on-surface-variant">Purse Saved</div>
                  </div>
                  <div className="p-3 rounded-DEFAULT bg-surface-container-low border border-outline-variant/40">
                    <div className="font-mono text-title-md text-on-surface tabular-nums whitespace-nowrap">
                      4 / 4
                    </div>
                    <div className="font-body text-label-sm text-on-surface-variant">Overseas Cap</div>
                  </div>
                  <div className="p-3 rounded-DEFAULT bg-surface-container-low border border-secondary/40">
                    <div className="font-mono text-title-md text-secondary tabular-nums whitespace-nowrap">
                      #1 Rank
                    </div>
                    <div className="font-body text-label-sm text-on-surface-variant">Room Standing</div>
                  </div>
                </div>
              </div>

              {/* Right: Competitive Pillars */}
              <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
                <div className="flex flex-col gap-gutter-sm">
                  <span className="font-body text-label-md text-primary uppercase tracking-wider">
                    HIGH-STAKES STRATEGY
                  </span>
                  <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface uppercase text-balance">
                    EVERY BID COUNTS. EVERY DECISION MATTERS.
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  {COMPETITIVE_PILLARS.map((pillar) => (
                    <div key={pillar.title} className="flex items-start gap-gutter-sm">
                      <span
                        className={`material-symbols-outlined mt-0.5 ${pillar.iconClass}`}
                        aria-hidden="true"
                      >
                        {pillar.icon}
                      </span>
                      <div>
                        <h3 className="font-title text-title-md text-on-surface">{pillar.title}</h3>
                        <p className="font-body text-body-md text-on-surface-variant">{pillar.description}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-gutter-md rounded-lg bg-surface-container border border-secondary/40 flex items-center gap-gutter-md">
                  <span className="material-symbols-outlined text-secondary text-headline-md" aria-hidden="true">
                    emoji_events
                  </span>
                  <p className="font-body text-body-md text-on-surface">
                    Select your ultimate <strong className="text-secondary">Playing XI</strong> when the gavel falls and see whose strategy dominates the arena.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* G. Final Call to Action */}
        <section className="relative overflow-hidden py-24 md:py-28">
          <div className="absolute inset-0 pointer-events-none">
            <img
              src="/images/cta_stadium_bg.jpg"
              alt="Night stadium floodlights"
              className="w-full h-full object-cover opacity-65 animate-floodlight"
            />
            <div className="absolute inset-0 stadium-cta-scrim" />
          </div>

          <div className="relative max-w-4xl mx-auto px-gutter-md md:px-page-margin text-center flex flex-col items-center gap-gutter-lg">
            <h2 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface uppercase text-balance">
              READY TO BUILD YOUR DREAM FRANCHISE?
            </h2>
            <p className="font-body text-body-lg text-on-surface-variant max-w-xl">
              Gather your friends. Enter the auction. Build your legacy.
            </p>
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="btn-gaming btn-gaming-gold magnetic-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-4 rounded-DEFAULT text-on-secondary font-body text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
            >
              <span className="material-symbols-outlined text-title-md btn-icon-anim relative z-10" aria-hidden="true">
                gavel
              </span>
              <span className="relative z-10">Start Your Auction</span>
            </button>
          </div>
        </section>
      </main>

      {/* H. Footer */}
      <footer className="bg-surface-container-lowest border-t border-outline-variant/40 py-12">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin flex flex-col gap-gutter-lg">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-lg">
            <div className="flex items-center gap-3">
              <img
                src="/images/aa11-logo.png"
                alt="Auction Arena XI Logo"
                className="w-10 h-10 rounded-DEFAULT object-contain bg-surface-container-low border border-secondary/30 p-0.5"
              />
              <div>
                <div className="font-headline text-title-md text-on-surface">AUCTION ARENA XI</div>
                <div className="font-body text-label-sm text-on-surface-variant">
                  Multiplayer Cricket Auction Strategy
                </div>
              </div>
            </div>

            <nav aria-label="Footer Navigation" className="flex flex-wrap items-center gap-x-gutter-lg gap-y-2">
              <Link
                to="/#about"
                className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors"
              >
                About
              </Link>
              <Link
                to="/#how-it-works"
                className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors"
              >
                How It Works
              </Link>
              <Link
                to="/login"
                className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors"
              >
                Login
              </Link>
              <Link
                to="/signup"
                className="font-body text-label-lg text-primary hover:underline transition-colors"
              >
                Sign Up
              </Link>
              <button
                type="button"
                onClick={() => setInfoModalKey('contact')}
                className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              >
                Contact
              </button>
              <button
                type="button"
                onClick={() => setInfoModalKey('privacy')}
                className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setInfoModalKey('terms')}
                className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              >
                Terms and Conditions
              </button>
              <Link
                to="/#disclaimer"
                className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors"
              >
                Disclaimer
              </Link>
            </nav>
          </div>

          <div
            id="disclaimer"
            className="pt-gutter-lg border-t border-outline-variant/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-md scroll-mt-16"
          >
            <p className="font-body text-label-sm text-outline max-w-3xl">
              Disclaimer: Auction Arena XI is an independent cricket auction strategy gaming platform created for entertainment and multiplayer competition. It is not affiliated with, endorsed by, or associated with the IPL, BCCI, or any official cricket league or franchise.
            </p>
            <span className="font-mono text-label-sm text-outline shrink-0">© 2026 Auction Arena XI</span>
          </div>
        </div>
      </footer>

      {/* Lightweight Info Modal for Footer Links (avoids broken #hero links without extra pages) */}
      {activeInfoModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setInfoModalKey(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="footer-info-title"
            className="w-full max-w-md rounded-xl bg-surface-container border border-outline-variant/70 p-gutter-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-outline-variant/40">
              <h2 id="footer-info-title" className="font-headline text-title-lg text-on-surface">
                {activeInfoModal.title}
              </h2>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setInfoModalKey(null)}
                className="w-8 h-8 rounded-DEFAULT bg-surface-container-high text-on-surface hover:text-primary inline-flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <p className="mt-4 font-body text-body-md text-on-surface-variant">{activeInfoModal.body}</p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setInfoModalKey(null)}
                className="btn-gaming btn-gaming-outline px-gutter-md py-2 rounded-DEFAULT text-on-surface font-body text-label-lg"
              >
                <span className="relative z-10">Close</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default HomePage;
