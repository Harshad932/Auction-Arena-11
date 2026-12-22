import { useSelector } from 'react-redux';
import { Link, useLocation } from 'react-router-dom';
import { selectIsAuthenticated } from '../../features/auth/authSlice';

function PublicFooter() {
  const { pathname } = useLocation();
  const isAuthenticated = useSelector(selectIsAuthenticated);

  const isLogin = pathname === '/login';
  const isSignUp = pathname === '/signup' || pathname === '/register';
  const isPrivacy = pathname === '/privacy-policy' || pathname === '/privacy';
  const isTerms = pathname === '/terms-and-conditions' || pathname === '/terms';

  const getLinkClass = (active) =>
    `font-body text-label-lg transition-colors ${
      active
        ? 'text-primary hover:underline'
        : 'text-on-surface-variant hover:text-primary'
    }`;

  return (
    <footer className="bg-surface-container-lowest border-t border-outline-variant/40 py-12">
      <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin flex flex-col gap-gutter-lg">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-lg">
          <Link to="/#hero" className="flex items-center gap-3 group">
            <img
              src="/images/aa11-logo.png"
              alt="Auction Arena XI Logo"
              className="w-10 h-10 rounded-DEFAULT object-contain bg-surface-container-low border border-secondary/30 p-0.5 transition-transform duration-state-change group-hover:scale-105"
            />
            <div>
              <div className="font-headline text-title-md text-on-surface">AUCTION ARENA XI</div>
              <div className="font-body text-label-sm text-on-surface-variant">
                Multiplayer Cricket Auction Strategy
              </div>
            </div>
          </Link>

          <nav aria-label="Footer Navigation" className="flex flex-wrap items-center gap-x-gutter-lg gap-y-2">
            <Link to="/#about" className={getLinkClass(false)}>
              About
            </Link>
            <Link to="/#how-it-works" className={getLinkClass(false)}>
              How It Works
            </Link>
            {isAuthenticated ? (
              <Link to="/dashboard" className={getLinkClass(true)}>
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  aria-current={isLogin ? 'page' : undefined}
                  className={getLinkClass(isLogin)}
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  aria-current={isSignUp ? 'page' : undefined}
                  className={getLinkClass(isSignUp)}
                >
                  Sign Up
                </Link>
              </>
            )}
            <Link
              to="/privacy-policy"
              aria-current={isPrivacy ? 'page' : undefined}
              className={getLinkClass(isPrivacy)}
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms-and-conditions"
              aria-current={isTerms ? 'page' : undefined}
              className={getLinkClass(isTerms)}
            >
              Terms and Conditions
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
  );
}

export default PublicFooter;
