import { useEffect, useRef, useState } from 'react';

function getStrength(value) {
  if (!value) {
    return { width: '0%', label: 'Strength', barClass: 'bg-primary-container' };
  }
  const score =
    Number(value.length >= 8) +
    Number(/[A-Z]/.test(value) && /[a-z]/.test(value)) +
    Number(/[0-9]/.test(value) && /[^A-Za-z0-9]/.test(value));

  if (score <= 1) return { width: '33%', label: 'Weak', barClass: 'bg-error' };
  if (score === 2) return { width: '66%', label: 'Good', barClass: 'bg-secondary' };
  return { width: '100%', label: 'Strong', barClass: 'bg-success' };
}

export default function ChangePasswordModal({ isOpen, onClose, onChangePassword }) {
  const currentRef = useRef(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [feedback, setFeedback] = useState({ message: '', isError: true });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({ message: '', isError: true });
      setIsSubmitting(false);
      return undefined;
    }
    setFeedback({ message: '', isError: true });
    const focusTimer = window.setTimeout(() => currentRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(focusTimer);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const strength = getStrength(newPassword);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    if (!currentPassword) {
      setFeedback({ message: 'Please enter your current password.', isError: true });
      currentRef.current?.focus();
      return;
    }
    if (newPassword.length < 8) {
      setFeedback({ message: 'New password must be at least 8 characters.', isError: true });
      return;
    }
    if (newPassword === currentPassword) {
      setFeedback({
        message: 'New password cannot be the same as your current password.',
        isError: true,
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ message: 'New password and confirmation do not match.', isError: true });
      return;
    }

    setIsSubmitting(true);
    setFeedback({ message: '', isError: true });
    try {
      const result = await onChangePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setFeedback({
        message: result?.message || 'Password updated successfully.',
        isError: false,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setFeedback({
        message:
          err?.data?.error?.details?.[0]?.message ||
          err?.data?.message ||
          'Unable to update password right now. Please try again.',
        isError: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-pw-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-scrim/75 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-lg bg-surface-container-low border border-primary/50 shadow-2xl overflow-hidden">
        <div className="px-gutter-lg py-4 border-b border-outline-variant/50 flex items-center justify-between bg-surface-container/60">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
              key
            </span>
            <h2 id="change-pw-title" className="font-headline text-title-lg text-on-surface">
              Change Password
            </h2>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close Change Password modal"
            className="w-8 h-8 rounded-DEFAULT bg-surface-container-high border border-outline-variant text-on-surface-variant hover:text-on-surface inline-flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-gutter-lg space-y-4">
          <div>
            <label htmlFor="current-pw-input" className="block font-body text-label-lg text-on-surface mb-1.5">
              Current Password
            </label>
            <input
              ref={currentRef}
              id="current-pw-input"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              className="arena-input w-full px-4 py-3 rounded-DEFAULT border font-body text-body-md"
            />
          </div>

          <div>
            <label htmlFor="new-pw-input" className="block font-body text-label-lg text-on-surface mb-1.5">
              New Password
            </label>
            <input
              id="new-pw-input"
              type="password"
              required
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="arena-input w-full px-4 py-3 rounded-DEFAULT border font-body text-body-md"
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex-1 h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
                <div
                  className={`h-full transition-all duration-state-change ${strength.barClass}`}
                  style={{ width: strength.width }}
                />
              </div>
              <span className="font-mono text-label-sm text-outline">{strength.label}</span>
            </div>
          </div>

          <div>
            <label htmlFor="confirm-pw-input" className="block font-body text-label-lg text-on-surface mb-1.5">
              Confirm Password
            </label>
            <input
              id="confirm-pw-input"
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="arena-input w-full px-4 py-3 rounded-DEFAULT border font-body text-body-md"
            />
          </div>

          {feedback.message ? (
            <p
              className={`font-body text-label-md ${feedback.isError ? 'text-error' : 'text-success'}`}
              role={feedback.isError ? 'alert' : 'status'}
            >
              {feedback.message}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn-gaming btn-gaming-primary w-full py-3.5 px-gutter-lg rounded-DEFAULT text-on-primary-container font-body text-label-lg inline-flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-title-md relative z-10" aria-hidden="true">
              check_circle
            </span>
            <span className="relative z-10">
              {isSubmitting ? 'Updating Password...' : 'Update Password'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
