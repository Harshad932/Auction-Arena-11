import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useHomepageMotion } from '../hooks/useHomepageMotion';

const REMEMBERED_USER_KEY = 'aa11_remembered_user';

function LoginPage() {
  const rootRef = useRef(null);
  const [view, setView] = useState('login');
  const [identifier, setIdentifier] = useState(() => {
    try {
      return window.localStorage.getItem(REMEMBERED_USER_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [rememberUsername, setRememberUsername] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBERED_USER_KEY));
    } catch {
      return false;
    }
  });
  const [showPassword, setShowPassword] = useState(false);
  const [alert, setAlert] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [resetOldPassword, setResetOldPassword] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetComplete, setResetComplete] = useState(false);
  const [showResetOldPassword, setShowResetOldPassword] = useState(false);
  const [showResetNewPassword, setShowResetNewPassword] = useState(false);
  const [showResetConfirmPassword, setShowResetConfirmPassword] = useState(false);

  useHomepageMotion(rootRef);

  const handleLogin = (event) => {
    event.preventDefault();
    if (!identifier.trim() || !password) {
      setAlert(
        !identifier.trim() && !password
          ? 'Please enter your username or email and password.'
          : !identifier.trim()
            ? 'Please enter your username or email.'
            : 'Please enter your password.'
      );
      return;
    }

    try {
      if (rememberUsername) {
        window.localStorage.setItem(REMEMBERED_USER_KEY, identifier.trim());
      } else {
        window.localStorage.removeItem(REMEMBERED_USER_KEY);
      }
    } catch {
      // Keep login usable when browser storage is unavailable.
    }

    setAlert('');
    setView('success');
  };

  const handleReset = (event) => {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
      setResetError('Enter a valid email address.');
      return;
    }
    if (!resetOldPassword) {
      setResetError('Enter your current password.');
      return;
    }
    if (resetNewPassword.length < 8) {
      setResetError('Your new password must be at least 8 characters.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setResetError('Your new password and confirmation do not match.');
      return;
    }
    setResetError('');
    setIdentifier(resetEmail.trim());
    setPassword(resetNewPassword);
    setResetComplete(true);
  };

  const returnToLogin = () => {
    setAlert('');
    setResetError('');
    setResetComplete(false);
    setView('login');
  };

  return (
    <div ref={rootRef} className="flex-1 relative overflow-hidden bg-surface-dim arena-section-glow flex items-center">
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <img
          src="/images/hero_stadium_night.jpg"
          alt=""
          className="w-full h-full object-cover opacity-85 brightness-115 contrast-110 animate-floodlight"
        />
        <div className="absolute inset-0 stadium-hero-scrim" />
      </div>

      <div className="relative z-10 w-full max-w-7xl mx-auto px-gutter-md md:px-page-margin py-6 md:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          <section aria-label="Arena Return Showcase" className="lg:col-span-6 flex flex-col gap-gutter-md">
            <div className="inline-flex items-center gap-gutter-sm self-start px-3.5 py-1.5 rounded-full bg-surface-container/85 backdrop-blur-sm border border-secondary/50">
              <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
              <span className="font-mono text-label-md text-secondary uppercase tracking-wider">
                LIVE PRIVATE AUCTION ROOMS
              </span>
            </div>

            <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-surface uppercase text-balance tracking-tight">
              WELCOME BACK TO THE ARENA.
            </h1>

            <p className="font-body text-body-lg text-on-surface max-w-prose text-pretty">
              Sign back into your franchise owner profile to host a private auction room, join friends at the bidding table, or resume live squad building.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
              <div className="card-3d card-3d-gold bg-surface-container/90 rounded-DEFAULT border border-secondary/45 p-3 flex flex-col gap-0.5">
                <span className="font-mono text-title-lg text-secondary tabular-nums">₹120 Cr</span>
                <span className="font-body text-label-sm text-on-surface-variant">Virtual Purse</span>
              </div>
              <div className="card-3d bg-surface-container/90 rounded-DEFAULT border border-primary/45 p-3 flex flex-col gap-0.5">
                <span className="font-mono text-title-lg text-primary tabular-nums">2–10</span>
                <span className="font-body text-label-sm text-on-surface-variant">Teams / Room</span>
              </div>
              <div className="card-3d bg-surface-container/90 rounded-DEFAULT border border-primary/45 p-3 flex flex-col gap-0.5">
                <span className="font-mono text-title-lg text-on-surface tabular-nums">15–20</span>
                <span className="font-body text-label-sm text-on-surface-variant">Squad Size</span>
              </div>
              <div className="card-3d card-3d-gold bg-surface-container/90 rounded-DEFAULT border border-secondary/45 p-3 flex flex-col gap-0.5">
                <span className="font-mono text-title-lg text-secondary tabular-nums">15s</span>
                <span className="font-body text-label-sm text-on-surface-variant">Bid Timer</span>
              </div>
            </div>

            <div className="card-3d bg-surface-container-low/80 backdrop-blur-md rounded-xl border border-primary/50 p-gutter-md flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-outline-variant/50">
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-2.5 h-2.5 rounded-full bg-success" aria-hidden="true" />
                  <span className="font-mono text-mono-sm text-on-surface uppercase tracking-wider">ROOM READY · LIVE TABLE</span>
                </div>
                <span className="card-3d-pop inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-container/15 text-primary border border-primary/45 font-mono text-label-sm">
                  <span className="material-symbols-outlined text-label-lg" aria-hidden="true">gavel</span>
                  LOT #16 ACTIVE
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-gutter-md">
                <div className="w-28 h-32 rounded-DEFAULT overflow-hidden bg-surface-container-lowest border border-primary/40 shrink-0">
                  <img
                    src="/images/player_kabir_singh.jpg"
                    alt="Kabir Singh player card preview"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="flex-1 flex flex-col gap-gutter-sm w-full">
                  <div className="card-3d-pop flex items-center justify-between gap-gutter-sm">
                    <div>
                      <span className="font-mono text-label-sm text-primary uppercase">TOP-ORDER BATTER · IND</span>
                      <h2 className="font-headline text-headline-md text-on-surface leading-tight">KABIR SINGH</h2>
                    </div>
                    <div className="text-right">
                      <span className="font-body text-label-sm text-on-surface-variant block">Current Bid</span>
                      <span className="font-mono text-title-lg text-secondary tabular-nums">₹11.50 Cr</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-outline-variant/40 text-label-sm font-mono text-on-surface-variant tabular-nums">
                    <span>Base: ₹1.50 Cr</span>
                    <span>Target Squad: 15–20</span>
                    <span className="text-success">Live Hammer</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section id="login-card" aria-labelledby="login-heading" className="lg:col-span-6">
            <div className="card-steady-spotlight bg-surface-container-low/85 backdrop-blur-md rounded-xl border border-primary/45 p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-md">
              {view === 'login' && (
                <div className="flex flex-col gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <h2 id="login-heading" className="font-headline text-headline-md text-on-surface tracking-tight">
                      Sign In to Your Account
                    </h2>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Enter your username or email to return to the auction table.
                    </p>
                  </div>

                  {alert && (
                    <div role="alert" className="flex items-center gap-gutter-sm px-3.5 py-2.5 rounded-DEFAULT bg-error-container/50 border border-error/45 text-on-error-container">
                      <span className="material-symbols-outlined text-title-md text-error shrink-0" aria-hidden="true">error</span>
                      <span className="font-body text-label-lg">{alert}</span>
                    </div>
                  )}

                  <form className="flex flex-col gap-gutter-md" onSubmit={handleLogin} noValidate>
                    <div className="flex flex-col gap-gutter-xs">
                      <label htmlFor="identifier" className="font-body text-label-lg text-on-surface">Username or Email</label>
                      <div className="relative flex items-center">
                        <span className="material-symbols-outlined text-title-md text-on-surface-variant absolute left-3.5 pointer-events-none" aria-hidden="true">person</span>
                        <input
                          id="identifier"
                          name="identifier"
                          type="text"
                          autoComplete="username"
                          required
                          value={identifier}
                          onChange={(event) => { setIdentifier(event.target.value); setAlert(''); }}
                          placeholder="Enter your username or email"
                          aria-invalid={Boolean(alert && !identifier.trim())}
                          className={`arena-input w-full pl-10 pr-3.5 py-2.5 rounded-DEFAULT border font-body text-body-md ${alert && !identifier.trim() ? 'input-error' : ''}`}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-gutter-xs">
                      <label htmlFor="password" className="font-body text-label-lg text-on-surface">Password</label>
                      <div className="relative flex items-center">
                        <span className="material-symbols-outlined text-title-md text-on-surface-variant absolute left-3.5 pointer-events-none" aria-hidden="true">lock</span>
                        <input
                          id="password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(event) => { setPassword(event.target.value); setAlert(''); }}
                          placeholder="Enter your password"
                          aria-invalid={Boolean(alert && !password)}
                          className={`arena-input w-full pl-10 pr-11 py-2.5 rounded-DEFAULT border font-body text-body-md ${alert && !password ? 'input-error' : ''}`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((shown) => !shown)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          aria-pressed={showPassword}
                          className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded-sm text-on-surface-variant hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors duration-state-change"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            {showPassword ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <label htmlFor="remember-username" className="inline-flex items-center gap-2 cursor-pointer select-none">
                        <input
                          id="remember-username"
                          name="rememberUsername"
                          type="checkbox"
                          checked={rememberUsername}
                          onChange={(event) => setRememberUsername(event.target.checked)}
                          className="w-4 h-4 rounded-sm bg-surface-container-lowest border-outline-variant text-primary-container focus:ring-primary focus:ring-offset-surface-container-low"
                        />
                        <span className="font-body text-label-lg text-on-surface-variant">Remember my username</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => { setResetError(''); setResetComplete(false); setView('reset'); }}
                        className="font-body text-label-lg text-primary hover:text-secondary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-sm transition-colors duration-state-change"
                      >
                        Forgot password?
                      </button>
                    </div>

                    <button
                      type="submit"
                      className="btn-gaming btn-gaming-primary magnetic-btn w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-DEFAULT text-on-primary-container font-body text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary mt-gutter-xs"
                    >
                      <span className="material-symbols-outlined text-title-md btn-icon-anim relative z-10" aria-hidden="true">login</span>
                      <span className="relative z-10">Login</span>
                    </button>
                  </form>

                  <p className="font-body text-label-sm text-secondary text-center">
                    Free virtual auction platform · No real money or betting
                  </p>
                  <div className="pt-gutter-sm border-t border-outline-variant/50 flex flex-wrap items-center justify-center gap-gutter-xs text-center">
                    <span className="font-body text-body-md text-on-surface-variant">New to Auction Arena XI?</span>
                    <Link to="/signup" className="font-body text-label-lg text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-sm">
                      Create Account
                    </Link>
                  </div>
                </div>
              )}

              {view === 'reset' && (
                <div className="flex flex-col gap-gutter-md">
                  {resetComplete ? (
                    <div className="flex flex-col items-center text-center gap-gutter-md py-gutter-lg">
                      <div className="w-16 h-16 rounded-full bg-success/15 border border-success/50 flex items-center justify-center text-success">
                        <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">check_circle</span>
                      </div>
                      <div className="flex flex-col gap-gutter-xs">
                        <h2 id="login-heading" className="font-headline text-headline-md text-on-surface">Password Updated</h2>
                        <p className="font-body text-body-md text-on-surface-variant text-pretty">
                          Your new password is ready. Sign in with {resetEmail.trim()}.
                        </p>
                      </div>
                      <button type="button" onClick={returnToLogin} className="btn-gaming btn-gaming-primary w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-DEFAULT text-on-primary-container font-body text-label-lg">
                        <span className="relative z-10">Back to Sign In</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-col gap-gutter-xs">
                        <div className="flex items-center gap-gutter-sm">
                          <span className="material-symbols-outlined text-title-lg text-secondary" aria-hidden="true">lock_reset</span>
                          <h2 id="login-heading" className="font-headline text-headline-md text-on-surface tracking-tight">Change Your Password</h2>
                        </div>
                        <p className="font-body text-body-md text-on-surface-variant text-pretty">
                          Verify your account with your email and current password, then choose a new password.
                        </p>
                      </div>

                      {resetError && (
                        <div role="alert" className="flex items-center gap-gutter-sm px-3.5 py-2.5 rounded-DEFAULT bg-error-container/50 border border-error/45 text-on-error-container">
                          <span className="material-symbols-outlined text-title-md text-error shrink-0" aria-hidden="true">error</span>
                          <span className="font-body text-label-lg">{resetError}</span>
                        </div>
                      )}

                      <form className="flex flex-col gap-gutter-md" onSubmit={handleReset} noValidate>
                        <div className="flex flex-col gap-gutter-xs">
                          <label htmlFor="reset-email" className="font-body text-label-lg text-on-surface">Email Address</label>
                          <div className="relative flex items-center">
                            <span className="material-symbols-outlined text-title-md text-on-surface-variant absolute left-3.5 pointer-events-none" aria-hidden="true">mail</span>
                            <input
                              id="reset-email"
                              name="resetEmail"
                              type="email"
                              autoComplete="email"
                              required
                              value={resetEmail}
                              onChange={(event) => { setResetEmail(event.target.value); setResetError(''); }}
                              placeholder="you@example.com"
                              aria-invalid={Boolean(resetError && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim()))}
                              className={`arena-input w-full pl-10 pr-3.5 py-2.5 rounded-DEFAULT border font-body text-body-md ${resetError && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim()) ? 'input-error' : ''}`}
                            />
                          </div>
                        </div>

                        {[
                          {
                            id: 'reset-old-password',
                            name: 'oldPassword',
                            label: 'Current Password',
                            value: resetOldPassword,
                            onChange: setResetOldPassword,
                            shown: showResetOldPassword,
                            toggle: () => setShowResetOldPassword((shown) => !shown),
                            autocomplete: 'current-password',
                          },
                          {
                            id: 'reset-new-password',
                            name: 'newPassword',
                            label: 'New Password',
                            value: resetNewPassword,
                            onChange: setResetNewPassword,
                            shown: showResetNewPassword,
                            toggle: () => setShowResetNewPassword((shown) => !shown),
                            autocomplete: 'new-password',
                          },
                          {
                            id: 'reset-confirm-password',
                            name: 'confirmPassword',
                            label: 'Confirm New Password',
                            value: resetConfirmPassword,
                            onChange: setResetConfirmPassword,
                            shown: showResetConfirmPassword,
                            toggle: () => setShowResetConfirmPassword((shown) => !shown),
                            autocomplete: 'new-password',
                          },
                        ].map((field) => (
                          <div key={field.id} className="flex flex-col gap-gutter-xs">
                            <label htmlFor={field.id} className="font-body text-label-lg text-on-surface">{field.label}</label>
                            <div className="relative flex items-center">
                              <span className="material-symbols-outlined text-title-md text-on-surface-variant absolute left-3.5 pointer-events-none" aria-hidden="true">lock</span>
                              <input
                                id={field.id}
                                name={field.name}
                                type={field.shown ? 'text' : 'password'}
                                autoComplete={field.autocomplete}
                                required
                                value={field.value}
                                onChange={(event) => { field.onChange(event.target.value); setResetError(''); }}
                                placeholder={field.label}
                                className="arena-input w-full pl-10 pr-11 py-2.5 rounded-DEFAULT border font-body text-body-md"
                              />
                              <button
                                type="button"
                                onClick={field.toggle}
                                aria-label={`${field.shown ? 'Hide' : 'Show'} ${field.label.toLowerCase()}`}
                                aria-pressed={field.shown}
                                className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded-sm text-on-surface-variant hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors duration-state-change"
                              >
                                <span className="material-symbols-outlined text-title-md" aria-hidden="true">{field.shown ? 'visibility_off' : 'visibility'}</span>
                              </button>
                            </div>
                          </div>
                        ))}

                        <button type="submit" className="btn-gaming btn-gaming-primary magnetic-btn w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-DEFAULT text-on-primary-container font-body text-label-lg">
                          <span className="material-symbols-outlined text-title-md btn-icon-anim relative z-10" aria-hidden="true">lock_reset</span>
                          <span className="relative z-10">Update Password</span>
                        </button>
                      </form>

                      <button type="button" onClick={returnToLogin} className="btn-gaming btn-gaming-outline w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-DEFAULT text-on-surface font-body text-label-lg">
                        <span className="material-symbols-outlined text-title-md relative z-10" aria-hidden="true">arrow_back</span>
                        <span className="relative z-10">Back to Sign In</span>
                      </button>
                    </>
                  )}
                </div>
              )}

              {view === 'success' && (
                <div className="flex flex-col items-center text-center gap-gutter-md py-gutter-lg">
                  <div className="w-16 h-16 rounded-full bg-success/15 border border-success/50 flex items-center justify-center text-success">
                    <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">check_circle</span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-mono text-mono-sm text-secondary uppercase tracking-wider">SIGNED IN · ARENA ACCESS READY</span>
                    <h2 id="login-heading" className="font-headline text-headline-lg text-on-surface uppercase">Welcome Back to the Arena</h2>
                    <p className="font-body text-body-md text-on-surface-variant max-w-md text-pretty">
                      Signed in as {identifier.trim()}. Head to the arena to create a private room or join an active bidding table.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-gutter-md w-full pt-gutter-sm">
                    <Link to="/#auction-preview" className="btn-gaming btn-gaming-primary magnetic-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-DEFAULT text-on-primary-container font-body text-label-lg">
                      <span className="material-symbols-outlined text-title-md btn-icon-anim relative z-10" aria-hidden="true">gavel</span>
                      <span className="relative z-10">Enter Arena Home</span>
                    </Link>
                    <button type="button" onClick={returnToLogin} className="btn-gaming btn-gaming-outline inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded-DEFAULT text-on-surface font-body text-label-lg">
                      <span className="relative z-10">Back to Sign In</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
