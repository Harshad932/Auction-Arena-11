import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { useLogoutUserMutation } from '../features/auth/authApi';
import { clearCredentials } from '../features/auth/authSlice';

function DashboardPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [logoutUser, { isLoading: isLoggingOut }] = useLogoutUserMutation();

  const handleLogout = async () => {
    try {
      await logoutUser().unwrap();
    } catch {
      // Clear local session state even if the network/server request fails.
    } finally {
      dispatch(clearCredentials());
      navigate('/login', { replace: true });
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 bg-surface text-on-surface">
      <h1 className="font-headline text-headline-lg">Dashboard</h1>
      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoggingOut}
        className="px-6 py-2.5 rounded-DEFAULT bg-surface-container-high border border-outline-variant text-on-surface font-body text-label-lg hover:border-primary hover:text-primary transition-colors cursor-pointer disabled:opacity-50"
      >
        {isLoggingOut ? 'Logging out...' : 'Logout'}
      </button>
    </main>
  );
}

export default DashboardPage;
