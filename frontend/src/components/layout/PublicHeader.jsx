import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useLocation } from 'react-router-dom';
import { selectIsAuthenticated } from '../../features/auth/authSlice';
import { useHomepageMotion } from '../../hooks/useHomepageMotion';

const NAV_LINKS = [
  { to: '/#hero', hash: '#hero', label: 'Home' },
  { to: '/#how-it-works', hash: '#how-it-works', label: 'How It Works' },
  { to: '/#features', hash: '#features', label: 'Features' },
  { to: '/#about', hash: '#about', label: 'About' },
];

function PublicHeader() {
  const { pathname, hash } = useLocation();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const headerRef = useRef(null);
  const menuButtonRef = useRef(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useHomepageMotion(headerRef);

  const isHome = pathname === '/';
  const isLogin = pathname === '/login';
  const isSignUp = pathname === '/signup' || pathname === '/register';

  const isSectionActive = (targetHash) => {
    if (!isHome) return false;
    if (targetHash === '#hero') return !hash || hash === '#hero';
    return hash === targetHash;
  };

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname, hash]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 bg-surface-container-lowest/85 backdrop-blur-md border-b border-outline-variant/40"
    >
      <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin h-16 py-2.5 flex items-center justify-between gap-gutter-md">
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
          {NAV_LINKS.map((link) => {
            const active = isSectionActive(link.hash);
            return (
              <Link
                key={link.to}
                to={link.to}
                aria-current={active ? 'location' : undefined}
                className={`nav-link-underline font-body text-label-lg hover:text-primary transition-colors duration-state-change ${
                  active ? 'text-on-surface' : 'text-on-surface-variant'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-gutter-sm shrink-0">
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className="btn-gaming btn-gaming-primary magnetic-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-DEFAULT text-on-primary-container font-body text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="relative z-10">Dashboard</span>
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                aria-current={isLogin ? 'page' : undefined}
                className={`btn-gaming btn-gaming-outline inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-DEFAULT text-on-surface font-body text-label-lg ${
                  isLogin ? 'border-primary text-primary' : ''
                }`}
              >
                <span className="relative z-10">Login</span>
              </Link>

              <Link
                to="/signup"
                aria-current={isSignUp ? 'page' : undefined}
                className="btn-gaming btn-gaming-primary magnetic-btn inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-2.5 rounded-DEFAULT text-on-primary-container font-body text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="relative z-10">Sign Up</span>
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          ref={menuButtonRef}
          id="mobile-menu-btn"
          type="button"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen ? 'true' : 'false'}
          aria-controls="public-mobile-menu"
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
        id="public-mobile-menu"
        className={`${mobileMenuOpen ? 'block' : 'hidden'} lg:hidden bg-surface-container-low border-t border-outline-variant/40 px-gutter-md py-gutter-md`}
      >
        <nav aria-label="Mobile Navigation" className="flex flex-col gap-gutter-sm">
          {NAV_LINKS.map((link) => {
            const active = isSectionActive(link.hash);
            return (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileMenuOpen(false)}
                aria-current={active ? 'location' : undefined}
                className={`py-2 font-body text-label-lg hover:text-primary ${
                  active ? 'text-on-surface' : 'text-on-surface-variant'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          <div className="pt-gutter-sm mt-gutter-xs border-t border-outline-variant/40 flex items-center gap-gutter-sm">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="btn-gaming btn-gaming-primary flex-1 py-2.5 text-center rounded-DEFAULT text-on-primary-container font-body text-label-lg"
              >
                <span className="relative z-10">Dashboard</span>
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isLogin ? 'page' : undefined}
                  className="btn-gaming btn-gaming-outline flex-1 py-2.5 text-center rounded-DEFAULT text-on-surface font-body text-label-lg"
                >
                  <span className="relative z-10">Login</span>
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isSignUp ? 'page' : undefined}
                  className="btn-gaming btn-gaming-primary flex-1 py-2.5 text-center rounded-DEFAULT text-on-primary-container font-body text-label-lg"
                >
                  <span className="relative z-10">Sign Up</span>
                </Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

export default PublicHeader;
