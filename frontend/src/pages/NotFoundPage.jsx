import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { selectIsAuthenticated } from '../features/auth/authSlice';

export default function NotFoundPage() {
  const isAuthenticated = useSelector(selectIsAuthenticated);

  return (
    <section className="flex-1 flex items-center justify-center bg-surface-dim px-gutter-md py-24">
      <div className="max-w-lg w-full text-center flex flex-col items-center gap-gutter-md bg-surface-container-low border border-primary/35 rounded-xl p-gutter-xl">
        <span className="font-mono text-label-md text-secondary uppercase tracking-widest px-3 py-1 rounded-full bg-secondary/15 border border-secondary/40">
          404 • OUT OF BOUNDS
        </span>
        <h1 className="font-headline text-display-lg-mobile md:text-headline-lg text-on-surface uppercase">
          Page Not Found
        </h1>
        <p className="font-body text-body-md text-on-surface-variant text-pretty">
          That pitch doesn&rsquo;t exist on Auction Arena XI. Head back home or jump into your dashboard to start a cricket auction room.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-2">
          <Link
            to="/"
            className="btn-gaming btn-gaming-primary inline-flex items-center justify-center gap-2 px-gutter-lg py-2.5 rounded-DEFAULT text-on-primary-container font-body text-label-lg"
          >
            <span className="relative z-10">Back to Home</span>
          </Link>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className="btn-gaming btn-gaming-outline inline-flex items-center justify-center gap-2 px-gutter-lg py-2.5 rounded-DEFAULT text-on-surface font-body text-label-lg"
            >
              <span className="relative z-10">Go to Dashboard</span>
            </Link>
          ) : (
            <Link
              to="/signup"
              className="btn-gaming btn-gaming-outline inline-flex items-center justify-center gap-2 px-gutter-lg py-2.5 rounded-DEFAULT text-on-surface font-body text-label-lg"
            >
              <span className="relative z-10">Play Free</span>
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
