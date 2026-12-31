import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useHomepageMotion } from '../hooks/useHomepageMotion';

const TOC_ITEMS = [
  { id: 'section-1', label: '01. Overview & Independence', mobileLabel: '01. Overview & Independence' },
  { id: 'section-2', label: '02. Information We Collect', mobileLabel: '02. Information We Collect' },
  { id: 'section-3', label: '03. How We Use Information', mobileLabel: '03. How We Use Info' },
  { id: 'section-4', label: '04. Automatic Room Cleanup', mobileLabel: '04. Automatic Room Cleanup' },
  { id: 'section-5', label: '05. AI-Assisted Evaluation', mobileLabel: '05. AI-Assisted Evaluation' },
  { id: 'section-6', label: '06. Cookies & Storage', mobileLabel: '06. Cookies & Storage' },
  { id: 'section-7', label: '07. How We Protect Data', mobileLabel: '07. Data Protection' },
  { id: 'section-8', label: '08. Sharing & Disclosure', mobileLabel: '08. Sharing & Disclosure' },
  { id: 'section-9', label: '09. Choices & Controls', mobileLabel: '09. Choices & Controls' },
  { id: 'section-10', label: '10. Age & Children’s Privacy', mobileLabel: '10. Age & Children' },
  { id: 'section-11', label: '11. Changes & Contact', mobileLabel: '11. Changes & Contact' },
];

const NEVER_COLLECT_ITEMS = [
  'No payment cards or banking info',
  'No government IDs',
  'No phone numbers',
  'No date of birth',
  'No profile photographs',
];

const USAGE_ITEMS = [
  'Providing account sign-in, single-device session enforcement, and Email + Username password resets.',
  'Running real-time private auction rooms and syncing live bids across participating owners.',
  'Enforcing fair-play virtual purse balances, squad limits, and overseas player rules.',
  'Generating post-auction Playing XI evaluations, preventing spam or abuse, and maintaining uptime.',
];

function PrivacyPolicyPage() {
  const rootRef = useRef(null);
  const [activeSection, setActiveSection] = useState('section-1');

  useHomepageMotion(rootRef);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Auction Arena XI — Privacy Policy';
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
    <div ref={rootRef} className="flex-1 bg-surface-dim">
        {/* B. Atmospheric Hero Banner */}
        <section className="relative overflow-hidden bg-surface-dim border-b border-primary/35">
          <div className="absolute inset-0 pointer-events-none">
            <img
              src="/images/hero_stadium_night.jpg"
              alt="Floodlit cricket stadium at night"
              className="w-full h-full object-cover object-center opacity-85 brightness-115 contrast-110 animate-floodlight"
            />
            <div className="absolute inset-0 stadium-hero-scrim" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-gutter-md md:px-page-margin py-10 md:py-12 flex flex-col gap-gutter-md">
            <div className="inline-flex items-center gap-gutter-sm self-start px-3.5 py-1.5 rounded-full bg-surface-container/85 backdrop-blur-sm border border-secondary/50">
              <span className="material-symbols-outlined text-label-lg text-secondary" aria-hidden="true">shield</span>
              <span className="font-mono text-label-md text-secondary uppercase tracking-wider">PRIVACY &amp; PLAYER TRUST</span>
            </div>

            <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface uppercase tracking-tight">
              PRIVACY POLICY
            </h1>

            <p className="font-body text-body-lg text-on-surface max-w-2xl text-pretty">
              How Auction Arena XI collects, protects, and clears your information.
            </p>

            <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low/90 border border-outline-variant/70 font-mono text-mono-sm text-on-surface">
                <span className="material-symbols-outlined text-label-lg text-primary" aria-hidden="true">calendar_today</span>
                Last Updated: December 31, 2026
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low/90 border border-primary/40 font-mono text-mono-sm text-primary">
                <span className="material-symbols-outlined text-label-lg" aria-hidden="true">sports_cricket</span>
                Free Virtual Platform
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-low/90 border border-secondary/45 font-mono text-mono-sm text-secondary">
                <span className="material-symbols-outlined text-label-lg" aria-hidden="true">auto_delete</span>
                Auto-Cleared Room Data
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
                    <span>Jump to Policy Section</span>
                  </span>
                  <span className="material-symbols-outlined text-on-surface-variant" aria-hidden="true">expand_more</span>
                </summary>
                <nav aria-label="Mobile Policy Sections" className="mt-gutter-md pt-gutter-md border-t border-outline-variant/40 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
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

                  <nav aria-label="Privacy Policy Table of Contents" className="flex flex-col gap-1">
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

                  {/* Key Privacy Highlights Summary */}
                  <div className="pt-gutter-md border-t border-outline-variant/50 flex flex-col gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-secondary uppercase tracking-wider">KEY PRIVACY HIGHLIGHTS</span>
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center gap-2 px-2.5 py-2 rounded-DEFAULT bg-surface-container border border-outline-variant/50">
                        <span className="material-symbols-outlined text-title-md text-success shrink-0" aria-hidden="true">credit_card_off</span>
                        <span className="font-body text-label-sm text-on-surface">No Real Money or Card Data</span>
                      </div>
                      <div className="flex items-center gap-2 px-2.5 py-2 rounded-DEFAULT bg-surface-container border border-outline-variant/50">
                        <span className="material-symbols-outlined text-title-md text-primary shrink-0" aria-hidden="true">devices</span>
                        <span className="font-body text-label-sm text-on-surface">Single-Device Session Security</span>
                      </div>
                      <div className="flex items-center gap-2 px-2.5 py-2 rounded-DEFAULT bg-surface-container border border-outline-variant/50">
                        <span className="material-symbols-outlined text-title-md text-secondary shrink-0" aria-hidden="true">delete_sweep</span>
                        <span className="font-body text-label-sm text-on-surface">Completed Rooms Auto-Deleted</span>
                      </div>
                    </div>
                  </div>

                  <Link
                    to="/terms-and-conditions"
                    className="btn-gaming btn-gaming-outline magnetic-btn w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-DEFAULT text-on-surface font-body text-label-lg"
                  >
                    <span className="material-symbols-outlined text-title-md btn-icon-anim relative z-10" aria-hidden="true">description</span>
                    <span className="relative z-10">Terms &amp; Conditions</span>
                  </Link>
                </div>
              </aside>

              {/* Right Main Policy Content Column */}
              <article className="card-steady-spotlight bg-surface-container-low/85 backdrop-blur-md rounded-xl border border-primary/40 p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-xl">
                {/* Section 1 */}
                <section id="section-1" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary/15 text-secondary border border-secondary/45 font-mono text-mono-sm">01</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Overview &amp; Independent Platform</h2>
                  </div>
                  <p className="font-body text-body-lg text-on-surface-variant text-pretty leading-relaxed">
                    Auction Arena XI is a free, private, entertainment-oriented multiplayer cricket auction game built for cricket enthusiasts who enjoy franchise strategy and live bidding with friends. Playing on Auction Arena XI involves zero real-money entry fees, wagering, betting, or cash prizes—every franchise operates strictly with a virtual ₹120 Crore purse.
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    Auction Arena XI is an independent gaming platform and is not affiliated with, sponsored by, endorsed by, or connected to the BCCI, ICC, IPL, or any official cricket league, governing body, or franchise.
                  </p>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 2 */}
                <section id="section-2" className="policy-section flex flex-col gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary border border-primary/45 font-mono text-mono-sm">02</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Information We Collect</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty">
                    We collect only the information needed to run your franchise profile, keep private auction rooms responsive, and protect your account.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                    <div className="bg-surface-container rounded-lg border border-outline-variant/60 p-gutter-md flex flex-col gap-gutter-xs">
                      <div className="flex items-center gap-gutter-sm text-primary">
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">badge</span>
                        <h3 className="font-title text-title-md text-on-surface">Account Information</h3>
                      </div>
                      <p className="font-body text-body-md text-on-surface-variant text-pretty">
                        Your first name, last name, unique permanent username, email address (used for account identity and Email + Username password reset verification—no reset emails are sent), and a securely hashed password.
                      </p>
                    </div>

                    <div className="bg-surface-container rounded-lg border border-outline-variant/60 p-gutter-md flex flex-col gap-gutter-xs">
                      <div className="flex items-center gap-gutter-sm text-secondary">
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">gavel</span>
                        <h3 className="font-title text-title-md text-on-surface">Temporary Room Data</h3>
                      </div>
                      <p className="font-body text-body-md text-on-surface-variant text-pretty">
                        Room participation, custom franchise name, abbreviation, chosen colour, live bids, withdrawals, purchased squads, Playing XI picks, captain/vice-captain choices, and evaluation scores.
                      </p>
                    </div>

                    <div className="bg-surface-container rounded-lg border border-outline-variant/60 p-gutter-md flex flex-col gap-gutter-xs">
                      <div className="flex items-center gap-gutter-sm text-success">
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">verified_user</span>
                        <h3 className="font-title text-title-md text-on-surface">Session &amp; Security Info</h3>
                      </div>
                      <p className="font-body text-body-md text-on-surface-variant text-pretty">
                        Encrypted HTTP-only refresh session cookies (one active device session at a time—signing in elsewhere logs out the previous device), live connection status for reconnection and host transfer, and basic rate-limiting/security logs.
                      </p>
                    </div>
                  </div>

                  <div className="callout-blue bg-surface-container-high/75 rounded-lg border border-primary/40 p-gutter-md flex flex-col gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">do_not_disturb_on</span>
                      <h3 className="font-title text-title-md text-on-surface">What We Never Collect</h3>
                    </div>
                    <div className="flex flex-wrap gap-gutter-sm">
                      {NEVER_COLLECT_ITEMS.map((item) => (
                        <span
                          key={item}
                          className="px-3 py-1 rounded-full bg-surface-container-lowest border border-outline-variant/60 font-body text-label-md text-on-surface"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 3 */}
                <section id="section-3" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary/15 text-secondary border border-secondary/45 font-mono text-mono-sm">03</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">How We Use Your Information</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    We use the information you provide strictly to operate and safeguard Auction Arena XI:
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm font-body text-body-md text-on-surface-variant">
                    {USAGE_ITEMS.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 bg-surface-container/65 rounded-DEFAULT p-3 border border-outline-variant/40">
                        <span className="material-symbols-outlined text-title-md text-primary shrink-0 mt-0.5" aria-hidden="true">check_circle</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 4 */}
                <section id="section-4" className="policy-section flex flex-col gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary/15 text-secondary border border-secondary/45 font-mono text-mono-sm">04</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Automatic Room Cleanup &amp; Data Retention</h2>
                  </div>

                  <div className="callout-gold bg-surface-container-high/80 rounded-xl border border-secondary/55 p-gutter-lg flex flex-col gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="material-symbols-outlined text-title-lg text-secondary" aria-hidden="true">auto_delete</span>
                      <h3 className="font-title text-title-lg text-on-surface">Completed Auction Rooms Are Automatically Deleted</h3>
                    </div>
                    <p className="font-body text-body-md text-on-surface text-pretty leading-relaxed">
                      Once a room is closed—or after all participants leave a completed or evaluated room—a <strong>30-minute cleanup grace window</strong> starts, after which <strong>auction-specific room data is permanently deleted</strong> (including rooms, franchises, bids, purchases, squads, Playing XI picks, and evaluation results). Abandoned lobbies close after 12 hours and abandoned live rooms after 6 hours. No completed auction history is retained for users.
                    </p>
                    <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                      Your account details remain active while your account is open so you can sign in anytime. Minimal security, operational, and legally required records may be retained separately for abuse prevention, diagnostics, and compliance.
                    </p>
                  </div>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 5 */}
                <section id="section-5" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary border border-primary/45 font-mono text-mono-sm">05</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">AI-Assisted Team Evaluation</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    After qualified teams lock their Playing XIs, only minimal gameplay data is sent for evaluation: <strong>batting slot order (1–11), player names, nationalities, roles, batting/bowling styles, and Captain / Vice-Captain / Wicketkeeper tags</strong>, plus your franchise name and abbreviation. Auction prices, remaining purse, bench players, email addresses, usernames, passwords, and users&rsquo; personal names are <strong>never</strong> sent to AI evaluation providers. If live AI services are temporarily unavailable, a built-in deterministic role-based scorer provides fallback rankings.
                  </p>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 6 */}
                <section id="section-6" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary border border-primary/45 font-mono text-mono-sm">06</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Cookies &amp; Essential Storage</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    We use strictly necessary secure cookies and essential browser storage to keep your session signed in safely and remember basic interface preferences. We do not sell your personal information, and we do not run intrusive third-party advertising trackers across Auction Arena XI.
                  </p>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 7 */}
                <section id="section-7" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary/15 text-secondary border border-secondary/45 font-mono text-mono-sm">07</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">How We Protect Your Data</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    We safeguard your account and gameplay sessions using strong password hashing, encrypted HTTPS connections, protected private rooms (requiring host approval to join), secure cookie-based sessions, automated rate limiting against spam and unauthorized access, and restricted administrative controls. Because no online system can guarantee 100% immunity from risk, we also encourage you to choose a strong, unique password for your account.
                  </p>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 8 */}
                <section id="section-8" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary border border-primary/45 font-mono text-mono-sm">08</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Sharing &amp; Disclosure</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    We never sell or rent your personal information. Information is shared only when necessary with trusted hosting/infrastructure providers and AI evaluation services (receiving only the minimal Playing XI data described in Section 05) operating on our behalf, or when required by applicable law to protect players and platform safety.
                  </p>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 9 */}
                <section id="section-9" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary border border-primary/45 font-mono text-mono-sm">09</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Your Choices &amp; Account Controls</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    You can update your first and last name and change your password anytime from your dashboard profile (usernames remain permanent once registered). To reset a forgotten password, verify both your matching email address and username—reusing your current password is not allowed. For account deletion, data access, or privacy questions, contact us below.
                  </p>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 10 */}
                <section id="section-10" className="policy-section flex flex-col gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary/15 text-secondary border border-secondary/45 font-mono text-mono-sm">10</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Age Guidelines &amp; Children’s Privacy</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    Auction Arena XI is designed for general cricket enthusiasts. Players under the minimum age required by applicable law in their region should use the platform only with parent or guardian permission, and we do not knowingly collect sensitive personal details from children.
                  </p>
                </section>

                <hr className="border-outline-variant/40" />

                {/* Section 11 & Contact Card */}
                <section id="section-11" className="policy-section flex flex-col gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary border border-primary/45 font-mono text-mono-sm">11</span>
                    <h2 className="font-headline text-headline-md text-on-surface tracking-tight">Changes to This Policy &amp; Contact</h2>
                  </div>
                  <p className="font-body text-body-md text-on-surface-variant text-pretty leading-relaxed">
                    We may update this Privacy Policy from time to time as Auction Arena XI grows. Whenever we make updates, we will revise the &ldquo;Last Updated&rdquo; date at the top of this page.
                  </p>

                  <div className="callout-blue bg-surface-container rounded-xl border border-primary/45 p-gutter-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-lg">
                    <div className="flex flex-col gap-gutter-sm">
                      <h3 className="font-title text-title-lg text-on-surface">Questions or Privacy Requests?</h3>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-md">
                        <a href="mailto:privacy@auctionarena11.com" className="inline-flex items-center gap-2 font-mono text-mono-sm text-primary hover:underline">
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">mail</span>
                          privacy@auctionarena11.com
                        </a>
                        <a href="mailto:support@auctionarena11.com" className="inline-flex items-center gap-2 font-mono text-mono-sm text-secondary hover:underline">
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">support_agent</span>
                          support@auctionarena11.com
                        </a>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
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
                        <span className="relative z-10">Home</span>
                      </Link>
                    </div>
                  </div>
                </section>
              </article>
            </div>
          </div>
        </section>
    </div>
  );
}

export default PrivacyPolicyPage;
