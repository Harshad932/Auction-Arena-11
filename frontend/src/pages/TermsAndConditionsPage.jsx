import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useHomepageMotion } from '../hooks/useHomepageMotion';

const TOC_ITEMS = [
  { id: 'section-1', label: '01. Acceptance & Overview', mobileLabel: '01. Acceptance & Overview' },
  { id: 'section-2', label: '02. Entertainment Only', mobileLabel: '02. Entertainment Only' },
  { id: 'section-3', label: '03. Accounts & Responsibilities', mobileLabel: '03. Accounts & Conduct' },
  { id: 'section-4', label: '04. Fair-Play Auction Rules', mobileLabel: '04. Fair-Play Auction Rules' },
  { id: 'section-5', label: '05. Playing XI & AI Evaluation', mobileLabel: '05. Playing XI & AI Scoring' },
  { id: 'section-6', label: '06. Prohibited Conduct', mobileLabel: '06. Prohibited Conduct' },
  { id: 'section-7', label: '07. Temporary Room Data', mobileLabel: '07. Temporary Room Data' },
  { id: 'section-8', label: '08. Independent Platform & IP', mobileLabel: '08. Independent Platform' },
  { id: 'section-9', label: '09. Suspension & Termination', mobileLabel: '09. Account Suspension' },
  { id: 'section-10', label: '10. Availability & Liability', mobileLabel: '10. Availability & Liability' },
  { id: 'section-11', label: '11. Changes, Law & Contact', mobileLabel: '11. Changes, Law & Contact' },
];

const PROHIBITED_ITEMS = [
  'Use bots, scripts, automation, or exploits to place bids or manipulate timers.',
  'Harass, abuse, or impersonate other players, or use offensive or infringing franchise names.',
  'Bypass private room approvals, rate limits, or platform security controls.',
  'Scrape, copy, reverse-engineer, or redistribute platform content without permission.',
];

function TermsAndConditionsPage() {
  const rootRef = useRef(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('section-1');

  useHomepageMotion(rootRef);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Auction Arena XI — Terms and Conditions';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !('IntersectionObserver' in window)) return undefined;

    const sections = root.querySelectorAll('.policy-section');
    if (!sections.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { rootMargin: '-18% 0px -65% 0px', threshold: 0 }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, []);

  return (
    <div id="top" ref={rootRef} className="min-h-screen flex flex-col overflow-x-clip">
      {/* A. Sticky Header */}
      <header className="sticky top-0 z-50 bg-surface-container-lowest/85 backdrop-blur-md border-b border-outline-variant/40">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-2 flex items-center justify-between gap-gutter-md">
          <Link to="/#hero" className="flex items-center gap-3 shrink-0 group">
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
          </Link>

          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-gutter-xl">
            <Link to="/#hero" className="nav-link-underline font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change">
              Home
            </Link>
            <Link to="/#how-it-works" className="nav-link-underline font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change">
              How It Works
            </Link>
            <Link to="/#features" className="nav-link-underline font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change">
              Features
            </Link>
            <Link to="/#about" className="nav-link-underline font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change">
              About
            </Link>
          </nav>

          <div className="hidden md:flex items-center gap-gutter-sm shrink-0">
            <Link
              to="/login"
              className="btn-gaming btn-gaming-outline inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-DEFAULT text-on-surface font-body text-label-lg"
            >
              <span className="relative z-10">Login</span>
            </Link>

            <Link
              to="/signup"
              className="btn-gaming btn-gaming-primary magnetic-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-DEFAULT text-on-primary-container font-body text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="relative z-10">Sign Up</span>
            </Link>
          </div>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen ? 'true' : 'false'}
            aria-controls="terms-mobile-menu"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-DEFAULT bg-surface-container-high border border-outline-variant text-on-surface transition-colors duration-state-change hover:text-primary cursor-pointer"
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              {mobileMenuOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>

        <div
          id="terms-mobile-menu"
          className={`${mobileMenuOpen ? 'block' : 'hidden'} lg:hidden bg-surface-container-low border-t border-outline-variant/40 px-gutter-md py-gutter-md`}
        >
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-gutter-sm">
            <Link to="/#hero" onClick={() => setMobileMenuOpen(false)} className="py-2 font-body text-label-lg text-on-surface-variant hover:text-primary">
              Home
            </Link>
            <Link to="/#how-it-works" onClick={() => setMobileMenuOpen(false)} className="py-2 font-body text-label-lg text-on-surface-variant hover:text-primary">
              How It Works
            </Link>
            <Link to="/#features" onClick={() => setMobileMenuOpen(false)} className="py-2 font-body text-label-lg text-on-surface-variant hover:text-primary">
              Features
            </Link>
            <Link to="/#about" onClick={() => setMobileMenuOpen(false)} className="py-2 font-body text-label-lg text-on-surface-variant hover:text-primary">
              About
            </Link>
            <div className="pt-gutter-sm mt-gutter-xs border-t border-outline-variant/40 flex items-center gap-gutter-sm">
              <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="btn-gaming btn-gaming-outline flex-1 py-2.5 text-center rounded-DEFAULT text-on-surface font-body text-label-lg">
                <span className="relative z-10">Login</span>
              </Link>
              <Link to="/signup" onClick={() => setMobileMenuOpen(false)} className="btn-gaming btn-gaming-primary flex-1 py-2.5 text-center rounded-DEFAULT text-on-primary-container font-body text-label-lg">
                <span className="relative z-10">Sign Up</span>
              </Link>
            </div>
          </nav>
        </div>
      </header>

      <main className="flex-1 bg-surface-dim">
        {/* B. Atmospheric Hero Banner */}
        <section className="relative overflow-hidden bg-surface-dim border-b border-primary/35">
          <div className="absolute inset-0 pointer-events-none">
            <img
              src="/images/cta_stadium_bg.jpg"
              alt="Floodlit cricket stadium at night"
              className="w-full h-full object-cover object-center opacity-80 brightness-110 contrast-110 animate-floodlight"
            />
            <div className="absolute inset-0 stadium-hero-scrim" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-gutter-md md:px-page-margin py-10 md:py-12 flex flex-col gap-gutter-md">
            <div className="inline-flex items-center gap-gutter-sm self-start px-3.5 py-1.5 rounded-full bg-surface-container/85 backdrop-blur-sm border border-secondary/50">
              <span className="material-symbols-outlined text-label-lg text-secondary" aria-hidden="true">gavel</span>
              <span className="font-mono text-label-md text-secondary uppercase tracking-wider">FAIR PLAY &amp; PLATFORM RULES</span>
            </div>

            <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface uppercase tracking-tight">
              TERMS AND CONDITIONS
            </h1>

            <p className="font-body text-body-lg text-on-surface max-w-2xl text-pretty">
              The ground rules for hosting, bidding, and competing fairly in Auction Arena XI.
            </p>

            <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low/90 border border-outline-variant/70 font-mono text-mono-sm text-on-surface">
                <span className="material-symbols-outlined text-label-lg text-primary" aria-hidden="true">calendar_today</span>
                Last Updated: December 22, 2026
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low/90 border border-primary/40 font-mono text-mono-sm text-primary">
                <span className="material-symbols-outlined text-label-lg" aria-hidden="true">sports_cricket</span>
                Free Entertainment Only
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low/90 border border-secondary/45 font-mono text-mono-sm text-secondary">
                <span className="material-symbols-outlined text-label-lg" aria-hidden="true">money_off</span>
                No Real-Money Betting
              </span>
            </div>
          </div>
        </section>

        {/* C. Two-Column Reading Stage */}
        <section className="arena-section-glow py-10 md:py-14">
          <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin">
            {/* Mobile Collapsible Section Navigator */}
            <div className="lg:hidden mb-gutter-lg">
              <details className="card-steady-spotlight bg-surface-container-low/90 rounded-xl border border-primary/40 p-gutter-md">
                <summary className="flex items-center justify-between cursor-pointer list-none font-headline text-title-lg text-on-surface">
                  <span className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-primary" aria-hidden="true">toc</span>
                    <span>Jump to Terms Section</span>
                  </span>
                  <span className="material-symbols-outlined text-on-surface-variant" aria-hidden="true">expand_more</span>
                </summary>
                <nav aria-label="Mobile Terms Sections" className="mt-gutter-md pt-gutter-md border-t border-outline-variant/40 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {TOC_ITEMS.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className="px-2.5 py-1.5 rounded-DEFAULT font-body text-label-lg text-on-surface-variant hover:text-primary hover:bg-surface-container"
                    >
                      {item.mobileLabel}
                    </a>
                  ))}
                </nav>
              </details>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-gutter-xl items-start">
              {/* Left Sticky Quick-Navigation Sidebar */}
              <aside className="hidden lg:block sticky top-20">
                <div className="card-steady-spotlight bg-surface-container-low/85 backdrop-blur-md rounded-xl border border-primary/40 p-gutter-md flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-outline-variant/50">
                    <span className="font-mono text-mono-sm text-primary uppercase tracking-wider">TABLE OF CONTENTS</span>
                    <span className="material-symbols-outlined text-title-md text-secondary" aria-hidden="true">menu_book</span>
                  </div>

                  <nav aria-label="Terms and Conditions Table of Contents" className="flex flex-col gap-1">
                    {TOC_ITEMS.map((item) => (
                      <a
                        key={item.id}
                        href={`#${item.id}`}
                        className={`toc-link px-2.5 py-1.5 rounded-DEFAULT border border-transparent font-body text-label-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container ${
                          activeSection === item.id ? 'toc-link-active' : ''
                        }`}
                      >
                        {item.label}
                      </a>
                    ))}
                  </nav>

                  {/* Arena Ground Rules Summary */}
                  <div className="pt-gutter-md border-t border-outline-variant/50 flex flex-col gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-secondary uppercase tracking-wider">ARENA GROUND RULES SUMMARY</span>
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-2 px-2.5 py-2 rounded-DEFAULT bg-surface-container border border-outline-variant/50">
                        <span className="material-symbols-outlined text-title-md text-secondary shrink-0" aria-hidden="true">account_balance_wallet</span>
                        <span className="font-body text-label-sm text-on-surface">100% Free Virtual Purse</span>
                      </div>
                      <div className="flex items-center gap-2 px-2.5 py-2 rounded-DEFAULT bg-surface-container border border-outline-variant/50">
                        <span className="material-symbols-outlined text-title-md text-primary shrink-0" aria-hidden="true">groups</span>
                        <span className="font-body text-label-sm text-on-surface">Private 2–10 Team Rooms</span>
                      </div>
                      <div className="flex items-center gap-2 px-2.5 py-2 rounded-DEFAULT bg-surface-container border border-outline-variant/50">
                        <span className="material-symbols-outlined text-title-md text-success shrink-0" aria-hidden="true">verified</span>
                        <span className="font-body text-label-sm text-on-surface">Official Decisions Are Final</span>
                      </div>
                    </div>
                  </div>

                  <Link
                    to="/privacy-policy"
                    className="btn-gaming btn-gaming-outline magnetic-btn w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-DEFAULT text-on-surface font-body text-label-lg"
                  >
                    <span className="material-symbols-outlined text-title-md btn-icon-anim relative z-10" aria-hidden="true">shield</span>
                    <span className="relative z-10">Privacy Policy</span>
                  </Link>
                </div>
              </aside>

              {/* Right Main Terms Content Column */}
              <article className="card-steady-spotlight bg-surface-container-low/85 backdrop-blur-md rounded-xl border border-primary/40 p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-xl">
                {/* Section 1 */}
                <section id="section-1" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary border border-primary/45 font-mono text-mono-sm">01</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Acceptance of Terms &amp; Platform Overview</h2>
                  </div>
                  <p className="font-body text-body-lg text-on-surface-variant text-pretty leading-relaxed">
                    By creating an account or accessing Auction Arena XI, you agree to be bound by these Terms and Conditions and our{' '}
                    <Link to="/privacy-policy" className="text-primary hover:underline">Privacy Policy</Link>. If you do not agree with any part of these Terms, please do not use the platform.
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    Auction Arena XI is an independent, free-to-play multiplayer cricket auction strategy game created purely for entertainment, tactical team building, and friendly competition among cricket enthusiasts.
                  </p>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 2 */}
                <section id="section-2" className="policy-section flex flex-col gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary/15 text-secondary border border-secondary/45 font-mono text-mono-sm">02</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Entertainment Only — No Real Money or Betting</h2>
                  </div>

                  <div className="callout-gold bg-surface-container-high/80 rounded-xl border border-secondary/55 p-gutter-lg flex flex-col gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="material-symbols-outlined text-title-lg text-secondary" aria-hidden="true">money_off</span>
                      <h3 className="font-title text-title-lg text-on-surface">Zero Real-World Monetary Value</h3>
                    </div>
                    <p className="font-body text-body-md text-on-surface text-pretty leading-relaxed">
                      The <strong>₹120 Cr virtual franchise purse</strong> and all player bids inside Auction Arena XI carry <strong>zero real-world monetary value</strong>. There are no entry fees, paid bidding currencies, deposits, withdrawals, cash prizes, real-money betting, wagering, or gambling of any kind on the platform.
                    </p>
                  </div>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 3 */}
                <section id="section-3" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary border border-primary/45 font-mono text-mono-sm">03</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Accounts &amp; User Responsibilities</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    When registering for Auction Arena XI, you agree to provide accurate details—including your full name, unique permanent username, email address, and password. Usernames cannot be changed after registration.
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    You are responsible for keeping your login credentials secure and for all activity performed under your account. Do not share your account with others, and do not create spam, duplicate, or automated accounts.
                  </p>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 4 */}
                <section id="section-4" className="policy-section flex flex-col gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary/15 text-secondary border border-secondary/45 font-mono text-mono-sm">04</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Private Rooms, Franchises &amp; Fair-Play Auction Rules</h2>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
                    <div className="bg-surface-container rounded-DEFAULT border border-primary/40 p-3 flex flex-col gap-0.5">
                      <span className="font-mono text-title-lg text-primary tabular-nums">2–10</span>
                      <span className="font-body text-label-sm text-on-surface-variant">Teams per Room</span>
                    </div>
                    <div className="bg-surface-container rounded-DEFAULT border border-secondary/45 p-3 flex flex-col gap-0.5">
                      <span className="font-mono text-title-lg text-secondary tabular-nums">15–20</span>
                      <span className="font-body text-label-sm text-on-surface-variant">Squad Size Limit</span>
                    </div>
                    <div className="bg-surface-container rounded-DEFAULT border border-primary/40 p-3 flex flex-col gap-0.5">
                      <span className="font-mono text-title-lg text-on-surface tabular-nums">Max 8</span>
                      <span className="font-body text-label-sm text-on-surface-variant">Overseas / Squad</span>
                    </div>
                    <div className="bg-surface-container rounded-DEFAULT border border-secondary/45 p-3 flex flex-col gap-0.5">
                      <span className="font-mono text-title-lg text-secondary tabular-nums">15s</span>
                      <span className="font-body text-label-sm text-on-surface-variant">Bid Timer Reset</span>
                    </div>
                  </div>

                  <ul className="flex flex-col gap-gutter-sm font-body text-body-md text-on-surface-variant">
                    <li className="bg-surface-container/65 rounded-DEFAULT p-3.5 border border-outline-variant/45 text-pretty">
                      <strong className="text-on-surface">Room Capacity &amp; Approval:</strong> Private rooms host <strong>2 to 10 participants</strong>. Every join or rejoin request requires host approval, and each player may participate in only one active auction room at a time.
                    </li>
                    <li className="bg-surface-container/65 rounded-DEFAULT p-3.5 border border-outline-variant/45 text-pretty">
                      <strong className="text-on-surface">Franchise Creation:</strong> Admitted participants have <strong>2 minutes</strong> to create a franchise name, abbreviation, and select a unique team colour; otherwise, they are automatically removed from the room.
                    </li>
                    <li className="bg-surface-container/65 rounded-DEFAULT p-3.5 border border-outline-variant/45 text-pretty">
                      <strong className="text-on-surface">Squad &amp; Overseas Limits:</strong> Owners must build a squad of <strong>15–20 players</strong> (with a maximum of <strong>8 overseas</strong> players) within the <strong>₹120 Cr</strong> virtual purse. Teams ending with fewer than 15 players are disqualified from final scoring.
                    </li>
                    <li className="bg-surface-container/65 rounded-DEFAULT p-3.5 border border-outline-variant/45 text-pretty">
                      <strong className="text-on-surface">Live Bidding &amp; Server Authority:</strong> All bids, increments, <strong>15-second countdown resets</strong>, withdrawals (permanent for the current player), and sales are validated and finalized solely by Auction Arena XI. Accepted bids and completed purchases cannot be edited or reversed by participants or hosts.
                    </li>
                    <li className="bg-surface-container/65 rounded-DEFAULT p-3.5 border border-outline-variant/45 text-pretty">
                      <strong className="text-on-surface">Category Progression &amp; Host Controls:</strong> Players may mark a category <strong>Done</strong> to signal readiness; the host may skip remaining players only after all eligible teams click Done. Hosts may pause/resume the room or remove disruptive or inactive participants (purchased players on discarded teams remain out of the pool).
                    </li>
                    <li className="bg-surface-container/65 rounded-DEFAULT p-3.5 border border-outline-variant/45 text-pretty">
                      <strong className="text-on-surface">Disconnections &amp; Host Transfer:</strong> Auctions continue during temporary disconnects, and players may reconnect during active bidding. If the host disconnects, host privileges permanently transfer to the next eligible participant by joining order.
                    </li>
                  </ul>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 5 */}
                <section id="section-5" className="policy-section flex flex-col gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary border border-primary/45 font-mono text-mono-sm">05</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Playing XI Submission &amp; AI Evaluation Disclaimer</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    Qualified teams select exactly <strong>11 players</strong> (maximum <strong>4 overseas</strong>, plus a distinct captain and vice-captain). Tied teams break first by combined batting and bowling score, then by team balance, and otherwise share joint victory.
                  </p>

                  <div className="callout-blue bg-surface-container-high/75 rounded-lg border border-primary/40 p-gutter-md flex items-start gap-gutter-sm">
                    <span className="material-symbols-outlined text-title-lg text-primary shrink-0 mt-0.5" aria-hidden="true">analytics</span>
                    <p className="font-body text-body-md text-on-surface text-pretty">
                      <strong>AI Evaluation Disclaimer:</strong> Team scores out of 100 and tactical explanations are generated automatically for friendly competition and entertainment. They are not guarantees of real-world cricket performance or official statistical rankings.
                    </p>
                  </div>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 6 */}
                <section id="section-6" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary/15 text-secondary border border-secondary/45 font-mono text-mono-sm">06</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Acceptable Use &amp; Prohibited Conduct</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty">
                    To keep every auction room fair, competitive, and welcoming, you agree not to:
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm font-body text-body-md text-on-surface-variant">
                    {PROHIBITED_ITEMS.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 bg-surface-container/65 rounded-DEFAULT p-3 border border-outline-variant/40">
                        <span className="material-symbols-outlined text-title-md text-error shrink-0 mt-0.5" aria-hidden="true">block</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 7 */}
                <section id="section-7" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary border border-primary/45 font-mono text-mono-sm">07</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Temporary Room Data &amp; No Auction History</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    Completed rooms, live bids, purchased squads, Playing XI selections, and evaluation results are cleared after final results are displayed. Auction Arena XI does not guarantee archival, storage, or retrieval of past auctions.
                  </p>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 8 */}
                <section id="section-8" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary/15 text-secondary border border-secondary/45 font-mono text-mono-sm">08</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Independent Platform &amp; Intellectual Property</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    Auction Arena XI is an independent entertainment platform and is not affiliated with, sponsored by, or endorsed by the BCCI, ICC, IPL, or any official cricket league, board, or franchise. All platform design, branding, code, and original visual assets belong to Auction Arena XI or their respective rights holders.
                  </p>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 9 */}
                <section id="section-9" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary border border-primary/45 font-mono text-mono-sm">09</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Account Suspension &amp; Termination</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    We reserve the right to suspend or restrict accounts that violate these Terms, disrupt or abuse private rooms, use automated scripts, or pose security risks to the community.
                  </p>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 10 */}
                <section id="section-10" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary border border-primary/45 font-mono text-mono-sm">10</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Service Availability, Warranties &amp; Limitation of Liability</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    Auction Arena XI is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis without warranties of uninterrupted access. Temporary network issues, scheduled maintenance, or third-party AI evaluation interruptions may occur. To the fullest extent permitted by law, Auction Arena XI is not liable for indirect, incidental, or consequential losses arising from use of this free service.
                  </p>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 11 & Contact Card */}
                <section id="section-11" className="policy-section flex flex-col gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary/15 text-secondary border border-secondary/45 font-mono text-mono-sm">11</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Changes to Terms, Governing Law &amp; Contact</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    We may revise these Terms as Auction Arena XI grows, updating the &ldquo;Last Updated&rdquo; date at the top of this page. Continued use of the platform after updates indicates your acceptance of the revised Terms. These Terms are governed by the applicable laws of India.
                  </p>

                  <div className="callout-blue bg-surface-container rounded-xl border border-primary/45 p-gutter-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-md">
                    <div className="min-w-0 flex flex-col gap-gutter-sm">
                      <h3 className="font-title text-title-lg text-on-surface">Questions About These Terms?</h3>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-md">
                        <a href="mailto:support@auctionarena11.com" className="inline-flex items-center gap-2 font-mono text-mono-sm text-primary hover:underline">
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">support_agent</span>
                          support@auctionarena11.com
                        </a>
                        <a href="mailto:legal@auctionarena11.com" className="inline-flex items-center gap-2 font-mono text-mono-sm text-secondary hover:underline">
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">mail</span>
                          legal@auctionarena11.com
                        </a>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <Link
                        to="/signup"
                        className="btn-gaming btn-gaming-primary magnetic-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-DEFAULT text-on-primary-container font-body text-label-lg"
                      >
                        <span className="material-symbols-outlined text-title-md btn-icon-anim relative z-10" aria-hidden="true">gavel</span>
                        <span className="relative z-10">Create Account</span>
                      </Link>
                      <Link
                        to="/"
                        className="btn-gaming btn-gaming-outline inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-DEFAULT text-on-surface font-body text-label-lg"
                      >
                        <span className="relative z-10">Arena Home</span>
                      </Link>
                    </div>
                  </div>
                </section>
              </article>
            </div>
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
                <div className="font-body text-label-sm text-on-surface-variant">Multiplayer Cricket Auction Strategy</div>
              </div>
            </div>

            <nav aria-label="Footer Navigation" className="flex flex-wrap items-center gap-x-gutter-lg gap-y-2">
              <Link to="/#about" className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors">About</Link>
              <Link to="/#how-it-works" className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors">How It Works</Link>
              <Link to="/login" className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors">Login</Link>
              <Link to="/signup" className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors">Sign Up</Link>
              <Link to="/privacy-policy" className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors">Privacy Policy</Link>
              <a href="#top" aria-current="page" className="font-body text-label-lg text-primary hover:underline transition-colors">Terms and Conditions</a>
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
    </div>
  );
}

export default TermsAndConditionsPage;
