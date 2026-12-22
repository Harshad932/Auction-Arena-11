import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useRegisterUserMutation } from '../features/auth/authApi';
import { FOOTER_INFO_ITEMS } from '../data/homepageData';
import { useHomepageMotion } from '../hooks/useHomepageMotion';

const PASSWORD_RULES = [
  { id: 'len', label: '8+ chars', test: (v) => v.length >= 8 },
  { id: 'upper', label: 'Uppercase', test: (v) => /[A-Z]/.test(v) },
  { id: 'num', label: 'Number', test: (v) => /[0-9]/.test(v) },
  { id: 'special', label: 'Special char', test: (v) => /[^A-Za-z0-9]/.test(v) },
];

const STRENGTH_LABELS = ['STRENGTH: —', 'WEAK', 'FAIR', 'GOOD', 'STRONG'];
const STRENGTH_BAR_CLASSES = [
  '',
  'bg-error',
  'bg-secondary',
  'bg-primary-container',
  'bg-success',
];
const STRENGTH_LABEL_CLASSES = [
  'text-on-surface-variant',
  'text-error',
  'text-secondary',
  'text-primary',
  'text-success',
];

const INITIAL_FORM = {
  fullName: '',
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
};

function SignUpPage() {
  const navigate = useNavigate();
  const rootRef = useRef(null);
  const infoDialogRef = useRef(null);
  const infoOpenerRef = useRef(null);
  const [registerUser, { isLoading: isSubmitting }] = useRegisterUserMutation();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [infoModalKey, setInfoModalKey] = useState(null);

  useHomepageMotion(rootRef);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Auction Arena XI — Register';
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    if (!infoModalKey) return undefined;
    const dialog = infoDialogRef.current;
    const focusable = dialog?.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    (focusable?.[0] ?? dialog)?.focus();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setInfoModalKey(null);
        return;
      }
      if (e.key !== 'Tab' || !dialog) return;

      const items = dialog.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (items.length === 0) {
        e.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      infoOpenerRef.current?.focus();
    };
  }, [infoModalKey]);

  const ruleResults = PASSWORD_RULES.map((rule) => ({
    ...rule,
    passed: rule.test(form.password),
  }));
  const passedRuleCount = ruleResults.filter((r) => r.passed).length;
  const strengthScore = form.password.length === 0 ? 0 : Math.max(1, passedRuleCount);
  const strengthLabel = form.password.length === 0 ? STRENGTH_LABELS[0] : STRENGTH_LABELS[strengthScore];
  const strengthLabelClass =
    form.password.length === 0 ? STRENGTH_LABEL_CLASSES[0] : STRENGTH_LABEL_CLASSES[strengthScore];

  const hasConfirmValue = form.confirmPassword.length > 0;
  const passwordsMatch = form.password === form.confirmPassword;

  const handleFieldChange = (field) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field] || (field === 'password' && errors.confirmPassword && value === form.confirmPassword)) {
      setErrors((prev) => ({
        ...prev,
        ...(errors[field] ? { [field]: '' } : {}),
        ...(field === 'password' && errors.confirmPassword && value === form.confirmPassword
          ? { confirmPassword: '' }
          : {}),
      }));
    }
    if (formError) {
      setFormError('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors = {};
    const trimmedName = form.fullName.trim();
    const trimmedUsername = form.username.trim();
    const trimmedEmail = form.email.trim();

    if (!trimmedName) {
      nextErrors.fullName = 'Please enter your full name.';
    } else if (trimmedName.length > 100) {
      nextErrors.fullName = 'Full name must be 100 characters or fewer.';
    }

    if (!trimmedUsername || trimmedUsername.length < 3) {
      nextErrors.username = 'Choose a username with at least 3 characters.';
    } else if (trimmedUsername.length > 30) {
      nextErrors.username = 'Username must be 30 characters or fewer.';
    } else if (!/^[a-zA-Z0-9_.-]+$/.test(trimmedUsername)) {
      nextErrors.username = 'Use only letters, numbers, dots, underscores, or hyphens.';
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (!form.password || form.password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.';
    }

    if (!form.confirmPassword || form.confirmPassword !== form.password) {
      nextErrors.confirmPassword = 'Passwords must match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError('');
      return;
    }

    setErrors({});
    setFormError('');

    try {
      await registerUser({
        fullName: trimmedName,
        username: trimmedUsername,
        email: trimmedEmail,
        password: form.password,
        confirmPassword: form.confirmPassword,
      }).unwrap();

      navigate('/login');
    } catch (err) {
      const apiDetails = err?.data?.error?.details;
      if (Array.isArray(apiDetails) && apiDetails.length > 0) {
        const mappedFieldErrors = {};
        apiDetails.forEach((detail) => {
          if (detail?.field && detail?.message) {
            mappedFieldErrors[detail.field] = detail.message;
          }
        });
        if (Object.keys(mappedFieldErrors).length > 0) {
          setErrors(mappedFieldErrors);
          return;
        }
      }

      if (err?.status === 'FETCH_ERROR' || err?.status === 'TIMEOUT_ERROR') {
        setFormError(
          'Unable to connect to the server. Please make sure the backend is running and try again.'
        );
        return;
      }

      setFormError(
        err?.data?.message || 'Unable to create your account right now. Please try again.'
      );
    }
  };

  const activeInfoModal = infoModalKey ? FOOTER_INFO_ITEMS[infoModalKey] : null;
  const openInfoModal = (event, key) => {
    infoOpenerRef.current = event.currentTarget;
    setInfoModalKey(key);
  };

  return (
    <div ref={rootRef} className="min-h-screen flex flex-col overflow-x-clip">
      {/* A. Navigation Bar (Matches Homepage Shell) */}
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
            <Link
              to="/#hero"
              className="nav-link-underline font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change"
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
            <Link
              to="/login"
              className="btn-gaming btn-gaming-outline inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-DEFAULT text-on-surface font-body text-label-lg"
            >
              <span className="relative z-10">Login</span>
            </Link>

            <a
              href="#register-card"
              aria-current="page"
              className="btn-gaming btn-gaming-primary magnetic-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-DEFAULT text-on-primary-container font-body text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="relative z-10">Sign Up</span>
            </a>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            id="mobile-menu-btn"
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen ? 'true' : 'false'}
            aria-controls="register-mobile-menu"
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
          id="register-mobile-menu"
          className={`${mobileMenuOpen ? 'block' : 'hidden'} lg:hidden bg-surface-container-low border-t border-outline-variant/40 px-gutter-md py-gutter-md`}
        >
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-gutter-sm">
            <Link
              to="/#hero"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 font-body text-label-lg text-on-surface-variant hover:text-primary"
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
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="btn-gaming btn-gaming-outline flex-1 py-2.5 text-center rounded-DEFAULT text-on-surface font-body text-label-lg"
              >
                <span className="relative z-10">Login</span>
              </Link>
              <a
                href="#register-card"
                aria-current="page"
                onClick={() => setMobileMenuOpen(false)}
                className="btn-gaming btn-gaming-primary flex-1 py-2.5 text-center rounded-DEFAULT text-on-primary-container font-body text-label-lg"
              >
                <span className="relative z-10">Sign Up</span>
              </a>
            </div>
          </nav>
        </div>
      </header>

      {/* B. Main Stage: Floodlit Stadium Backdrop + 2-Column Auth Layout */}
      <main className="flex-1 relative overflow-hidden bg-surface-dim arena-section-glow">
        <div className="absolute inset-0 pointer-events-none">
          <img
            src="/images/hero_stadium_night.jpg"
            alt="Floodlit cricket stadium at night"
            className="w-full h-full object-cover opacity-85 brightness-115 contrast-110 animate-floodlight"
          />
          <div className="absolute inset-0 stadium-hero-scrim" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-gutter-md md:px-page-margin py-5 md:py-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg xl:gap-gutter-xl items-start">
            {/* Left Column: Franchise Entry Showcase */}
            <section
              aria-label="Franchise Entry Showcase"
              className="lg:col-span-6 lg:sticky lg:top-20 flex flex-col gap-3.5 xl:gap-4"
            >
              <div className="inline-flex items-center gap-gutter-sm self-start px-3.5 py-1.5 rounded-full bg-surface-container/85 backdrop-blur-sm border border-secondary/50">
                <span className="w-2 h-2 rounded-full bg-secondary" aria-hidden="true" />
                <span className="font-mono text-label-md text-secondary uppercase tracking-wider">
                  FREE TO PLAY · PRIVATE AUCTION ROOMS
                </span>
              </div>

              <h1 className="font-headline text-display-lg-mobile md:text-[44px] md:leading-[48px] xl:text-display-lg text-on-surface uppercase text-balance tracking-tight">
                CLAIM YOUR SEAT AT THE AUCTION TABLE.
              </h1>

              <p className="font-body text-[15px] leading-[23px] xl:text-body-lg text-on-surface max-w-prose text-pretty">
                Register your franchise owner profile, launch private IPL-style auction rooms with friends, and outbid rival owners in real time to build your ultimate Playing XI.
              </p>

              {/* Compact 3D Glowing Highlight Strip for Core Platform Rules */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
                <div className="card-3d card-3d-gold bg-surface-container/90 rounded-DEFAULT border border-secondary/45 p-2.5 xl:p-3 flex flex-col gap-0.5">
                  <span className="font-mono text-title-lg text-secondary tabular-nums whitespace-nowrap">₹120 Cr</span>
                  <span className="font-body text-label-sm text-on-surface-variant">Virtual Purse</span>
                </div>
                <div className="card-3d bg-surface-container/90 rounded-DEFAULT border border-primary/45 p-2.5 xl:p-3 flex flex-col gap-0.5">
                  <span className="font-mono text-title-lg text-primary tabular-nums whitespace-nowrap">2–10</span>
                  <span className="font-body text-label-sm text-on-surface-variant">Teams / Room</span>
                </div>
                <div className="card-3d bg-surface-container/90 rounded-DEFAULT border border-primary/45 p-2.5 xl:p-3 flex flex-col gap-0.5">
                  <span className="font-mono text-title-lg text-on-surface tabular-nums whitespace-nowrap">~400</span>
                  <span className="font-body text-label-sm text-on-surface-variant">Player Pool</span>
                </div>
                <div className="card-3d card-3d-gold bg-surface-container/90 rounded-DEFAULT border border-secondary/45 p-2.5 xl:p-3 flex flex-col gap-0.5">
                  <span className="font-mono text-title-lg text-secondary tabular-nums">AI</span>
                  <span className="font-body text-label-sm text-on-surface-variant">XI Evaluation</span>
                </div>
              </div>

              {/* Collectible 3D Tilted Owner Pass / Franchise Preview Card */}
              <div className="card-3d bg-surface-container-low/80 backdrop-blur-md rounded-xl border border-primary/50 p-3.5 xl:p-gutter-md flex flex-col gap-3">
                <div className="flex items-center justify-between gap-gutter-sm pb-2.5 border-b border-outline-variant/50">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="w-2.5 h-2.5 rounded-full bg-success" aria-hidden="true" />
                    <span className="font-mono text-mono-sm text-on-surface uppercase tracking-wider">
                      OWNER PASS · ROOM #AX-409
                    </span>
                  </div>
                  <span className="card-3d-pop inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary/20 text-secondary border border-secondary/50 font-mono text-label-sm whitespace-nowrap">
                    <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                      verified
                    </span>
                    FRANCHISE READY
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-3.5 xl:gap-gutter-md">
                  <div className="w-24 h-28 xl:w-28 xl:h-32 rounded-DEFAULT overflow-hidden bg-surface-container-lowest border border-primary/40 shrink-0">
                    <img
                      src="/images/player_arjun_verma.jpg"
                      alt="Arjun Verma player card preview"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>

                  <div className="flex-1 flex flex-col gap-2.5 w-full min-w-0">
                    <div className="card-3d-pop flex items-center justify-between gap-gutter-sm">
                      <div className="min-w-0">
                        <span className="font-mono text-label-sm text-primary uppercase">
                          FEATURED LOT · ALL-ROUNDER
                        </span>
                        <h2 className="font-headline text-headline-md text-on-surface leading-tight">
                          ARJUN VERMA
                        </h2>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-body text-label-sm text-on-surface-variant block">Current Bid</span>
                        <span className="font-mono text-title-lg text-secondary tabular-nums whitespace-nowrap">
                          ₹14.50 Cr
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-outline-variant/40 text-label-sm font-mono text-on-surface-variant tabular-nums">
                      <span className="whitespace-nowrap">Base: ₹2.00 Cr</span>
                      <span className="whitespace-nowrap">Target Squad: 15–20</span>
                      <span className="text-success whitespace-nowrap">Live Hammer</span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Right Column: Compact Steady Registration Card */}
            <section id="register-card" aria-labelledby="register-heading" className="lg:col-span-6 lg:max-w-lg lg:ml-auto w-full scroll-mt-16">
              <div className="card-steady-spotlight bg-surface-container-low/85 backdrop-blur-md rounded-xl border border-primary/45 p-5 md:p-6 flex flex-col gap-3.5">
                <div className="flex flex-col gap-0.5">
                  <h2
                    id="register-heading"
                    className="font-headline text-[24px] leading-[28px] text-on-surface tracking-tight"
                  >
                    Create Your Account
                  </h2>
                  <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
                    Instant access — no email verification needed.
                  </p>
                </div>

                <form className="flex flex-col gap-3" onSubmit={handleSubmit} noValidate>
                  {formError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-DEFAULT border border-error/50 bg-error-container/30 px-3 py-2 text-[12px] leading-[16px] text-error"
                    >
                      <span
                        className="material-symbols-outlined text-[16px] shrink-0 mt-0.5"
                        aria-hidden="true"
                      >
                        error
                      </span>
                      <span className="flex-1">{formError}</span>
                    </div>
                  )}

                  {/* 1. Full Name */}
                  <div className="flex flex-col gap-1">
                    <label htmlFor="full-name" className="font-body text-[13px] font-semibold leading-[16px] text-on-surface">
                      Full Name
                    </label>
                    <div className="relative flex items-center">
                      <span
                        className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none"
                        aria-hidden="true"
                      >
                        person
                      </span>
                      <input
                        id="full-name"
                        name="fullName"
                        type="text"
                        autoComplete="name"
                        required
                        value={form.fullName}
                        onChange={handleFieldChange('fullName')}
                        aria-invalid={errors.fullName ? 'true' : 'false'}
                        aria-describedby={errors.fullName ? 'full-name-error' : undefined}
                        placeholder="Enter your full name"
                        className={`arena-input w-full pl-9 pr-3 py-2 rounded-DEFAULT border font-body text-[14px] leading-[20px] ${
                          errors.fullName ? 'input-error' : ''
                        }`}
                      />
                    </div>
                    {errors.fullName && (
                      <p id="full-name-error" className="font-body text-[11px] leading-[14px] text-error">
                        {errors.fullName}
                      </p>
                    )}
                  </div>

                  {/* 2. Username */}
                  <div className="flex flex-col gap-1">
                    <label htmlFor="username" className="font-body text-[13px] font-semibold leading-[16px] text-on-surface">
                      Username
                    </label>
                    <div className="relative flex items-center">
                      <span
                        className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none"
                        aria-hidden="true"
                      >
                        alternate_email
                      </span>
                      <input
                        id="username"
                        name="username"
                        type="text"
                        autoComplete="username"
                        required
                        value={form.username}
                        onChange={handleFieldChange('username')}
                        aria-invalid={errors.username ? 'true' : 'false'}
                        aria-describedby={
                          errors.username ? 'username-hint username-error' : 'username-hint'
                        }
                        placeholder="Choose a unique username"
                        className={`arena-input w-full pl-9 pr-3 py-2 rounded-DEFAULT border font-body text-[14px] leading-[20px] ${
                          errors.username ? 'input-error' : ''
                        }`}
                      />
                    </div>
                    <p id="username-hint" className="font-body text-[11px] leading-[14px] text-on-surface-variant">
                      Unique across the arena · cannot be changed later
                    </p>
                    {errors.username && (
                      <p id="username-error" className="font-body text-[11px] leading-[14px] text-error">
                        {errors.username}
                      </p>
                    )}
                  </div>

                  {/* 3. Email Address */}
                  <div className="flex flex-col gap-1">
                    <label htmlFor="email" className="font-body text-[13px] font-semibold leading-[16px] text-on-surface">
                      Email Address
                    </label>
                    <div className="relative flex items-center">
                      <span
                        className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none"
                        aria-hidden="true"
                      >
                        mail
                      </span>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={form.email}
                        onChange={handleFieldChange('email')}
                        aria-invalid={errors.email ? 'true' : 'false'}
                        aria-describedby={errors.email ? 'email-hint email-error' : 'email-hint'}
                        placeholder="you@example.com"
                        className={`arena-input w-full pl-9 pr-3 py-2 rounded-DEFAULT border font-body text-[14px] leading-[20px] ${
                          errors.email ? 'input-error' : ''
                        }`}
                      />
                    </div>
                    <p id="email-hint" className="font-body text-[11px] leading-[14px] text-on-surface-variant">
                      Stored for your account &amp; password resets
                    </p>
                    {errors.email && (
                      <p id="email-error" className="font-body text-[11px] leading-[14px] text-error">
                        {errors.email}
                      </p>
                    )}
                  </div>

                  {/* 4. Password + Live Strength Meter */}
                  <div className="flex flex-col gap-1">
                    <label htmlFor="password" className="font-body text-[13px] font-semibold leading-[16px] text-on-surface">
                      Password
                    </label>
                    <div className="relative flex items-center">
                      <span
                        className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none"
                        aria-hidden="true"
                      >
                        lock
                      </span>
                      <input
                        id="password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={form.password}
                        onChange={handleFieldChange('password')}
                        aria-invalid={errors.password ? 'true' : 'false'}
                        aria-describedby={errors.password ? 'password-error' : undefined}
                        placeholder="Create a strong password"
                        className={`arena-input w-full pl-9 pr-10 py-2 rounded-DEFAULT border font-body text-[14px] leading-[20px] ${
                          errors.password ? 'input-error' : ''
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword ? 'true' : 'false'}
                        className="absolute right-1.5 inline-flex items-center justify-center w-7 h-7 rounded-sm text-on-surface-variant hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors duration-state-change cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          {showPassword ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>

                    {/* Live Password Strength Meter */}
                    <div className="flex flex-col gap-1 pt-0.5">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <div className="grid grid-cols-4 gap-1 flex-1" aria-hidden="true">
                          {[0, 1, 2, 3].map((idx) => {
                            const filled = form.password.length > 0 && idx < strengthScore;
                            return (
                              <span
                                key={idx}
                                className={`h-1 rounded-full transition-colors duration-state-change ${
                                  filled ? STRENGTH_BAR_CLASSES[strengthScore] : 'bg-surface-container-highest'
                                }`}
                              />
                            );
                          })}
                        </div>
                        <span className={`font-mono text-[11px] font-semibold whitespace-nowrap ${strengthLabelClass}`}>
                          {strengthLabel}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-body text-[11px] leading-[14px]">
                        {ruleResults.map((rule) => (
                          <span
                            key={rule.id}
                            className={`inline-flex items-center gap-1 ${
                              rule.passed ? 'text-success' : 'text-on-surface-variant'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                              {rule.passed ? 'check_circle' : 'radio_button_unchecked'}
                            </span>
                            {rule.label}
                          </span>
                        ))}
                      </div>
                    </div>
                    {errors.password && (
                      <p id="password-error" className="font-body text-[11px] leading-[14px] text-error">
                        {errors.password}
                      </p>
                    )}
                  </div>

                  {/* 5. Confirm Password + Live Match Indicator */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <label htmlFor="confirm-password" className="font-body text-[13px] font-semibold leading-[16px] text-on-surface">
                        Confirm Password
                      </label>
                      {hasConfirmValue && (
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            passwordsMatch ? 'text-success' : 'text-error'
                          }`}
                        >
                          {passwordsMatch ? 'MATCHES' : 'NO MATCH'}
                        </span>
                      )}
                    </div>
                    <div className="relative flex items-center">
                      <span
                        className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none"
                        aria-hidden="true"
                      >
                        lock
                      </span>
                      <input
                        id="confirm-password"
                        name="confirmPassword"
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={form.confirmPassword}
                        onChange={handleFieldChange('confirmPassword')}
                        aria-invalid={errors.confirmPassword ? 'true' : 'false'}
                        aria-describedby={errors.confirmPassword ? 'confirm-error' : undefined}
                        placeholder="Re-enter your password"
                        className={`arena-input w-full pl-9 pr-10 py-2 rounded-DEFAULT border font-body text-[14px] leading-[20px] ${
                          errors.confirmPassword ? 'input-error' : ''
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        aria-pressed={showConfirmPassword ? 'true' : 'false'}
                        className="absolute right-1.5 inline-flex items-center justify-center w-7 h-7 rounded-sm text-on-surface-variant hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors duration-state-change cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          {showConfirmPassword ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>
                    {errors.confirmPassword && (
                      <p id="confirm-error" className="font-body text-[11px] leading-[14px] text-error">
                        {errors.confirmPassword}
                      </p>
                    )}
                  </div>

                  {/* Primary Submit Button */}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-gaming btn-gaming-primary magnetic-btn w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-DEFAULT text-on-primary-container font-body text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary mt-1"
                  >
                    <span
                      className="material-symbols-outlined text-[18px] btn-icon-anim relative z-10"
                      aria-hidden="true"
                    >
                      gavel
                    </span>
                    <span className="relative z-10">
                      {isSubmitting ? 'Creating Account...' : 'Create Account'}
                    </span>
                  </button>
                </form>

                {/* Inline Terms / Privacy & Free-Play Note */}
                <p className="font-body text-[11px] leading-[15px] text-on-surface-variant text-center text-pretty">
                  By creating an account, you agree to our{' '}
                  <button
                    type="button"
                    onClick={(event) => openInfoModal(event, 'terms')}
                    className="text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-sm cursor-pointer"
                  >
                    Terms &amp; Conditions
                  </button>{' '}
                  and{' '}
                  <button
                    type="button"
                    onClick={(event) => openInfoModal(event, 'privacy')}
                    className="text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-sm cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                  .{' '}
                  <span className="text-secondary">
                    100% free virtual auction — no real money or betting.
                  </span>
                </p>

                {/* Card Footer Link Row */}
                <div className="pt-2.5 border-t border-outline-variant/50 flex items-center justify-center gap-gutter-xs">
                  <span className="font-body text-[13px] text-on-surface-variant">
                    Already have an account?
                  </span>
                  <Link
                    to="/login"
                    className="font-body text-[13px] font-semibold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-sm"
                  >
                    Login
                  </Link>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* H. Footer (Matches Homepage Shell) */}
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
              <a
                href="#register-card"
                aria-current="page"
                className="font-body text-label-lg text-primary hover:underline transition-colors"
              >
                Sign Up
              </a>
              <button
                type="button"
                onClick={(event) => openInfoModal(event, 'privacy')}
                className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={(event) => openInfoModal(event, 'terms')}
                className="font-body text-label-lg text-on-surface-variant hover:text-primary transition-colors cursor-pointer"
              >
                Terms and Conditions
              </button>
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

      {activeInfoModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setInfoModalKey(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="register-info-title"
            ref={infoDialogRef}
            tabIndex={-1}
            className="w-full max-w-md rounded-xl bg-surface-container border border-outline-variant/70 p-gutter-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-outline-variant/40">
              <h2 id="register-info-title" className="font-headline text-title-lg text-on-surface">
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

export default SignUpPage;
