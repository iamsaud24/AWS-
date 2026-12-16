import React, { useState } from 'react';
import { KeyRound, CheckCircle2 } from 'lucide-react';

interface OwnerResetPasswordFormProps {
  onResetPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onSuccess?: () => void;
  compact?: boolean;
}

export const OwnerResetPasswordForm: React.FC<OwnerResetPasswordFormProps> = ({
  onResetPassword,
  onSuccess,
  compact = false,
}) => {
  const [previousPassword, setPreviousPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!previousPassword.trim()) {
      setError('Please enter your previous password / PIN.');
      return;
    }
    if (newPassword.trim().length < 4) {
      setError('New password / PIN must be at least 4 characters.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (newPassword.trim() === previousPassword.trim()) {
      setError('New password / PIN must be different from the previous one.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onResetPassword(previousPassword.trim(), newPassword.trim());
      setPreviousPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMessage('Owner password updated and saved to database.');
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update owner password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3" data-testid="owner-reset-password-form">
      <div className="flex items-center gap-2">
        <KeyRound className="w-4 h-4 text-[#B8860B] shrink-0" />
        <div className="text-xs font-bold text-[#09090B]">
          Reset Owner Password / PIN
        </div>
      </div>
      <p className="text-[11px] text-[#52525B] leading-relaxed">
        Verify your previous password / PIN to set a new Owner Mode password in the database.
      </p>

      <div className={compact ? 'space-y-2.5' : 'grid grid-cols-1 sm:grid-cols-3 gap-3'}>
        <div>
          <label
            htmlFor={compact ? 'reset-prev-compact' : 'reset-prev-dashboard'}
            className="block text-[11px] font-bold text-[#09090B] mb-1"
          >
            Previous Password *
          </label>
          <input
            id={compact ? 'reset-prev-compact' : 'reset-prev-dashboard'}
            type="password"
            autoComplete="current-password"
            value={previousPassword}
            onChange={(e) => setPreviousPassword(e.target.value)}
            placeholder="Enter previous password"
            className="w-full px-3.5 py-2 rounded-full text-xs liquid-glass-input"
          />
        </div>

        <div>
          <label
            htmlFor={compact ? 'reset-new-compact' : 'reset-new-dashboard'}
            className="block text-[11px] font-bold text-[#09090B] mb-1"
          >
            New Password *
          </label>
          <input
            id={compact ? 'reset-new-compact' : 'reset-new-dashboard'}
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Min 4 characters"
            className="w-full px-3.5 py-2 rounded-full text-xs liquid-glass-input"
          />
        </div>

        <div>
          <label
            htmlFor={compact ? 'reset-confirm-compact' : 'reset-confirm-dashboard'}
            className="block text-[11px] font-bold text-[#09090B] mb-1"
          >
            Confirm New Password *
          </label>
          <input
            id={compact ? 'reset-confirm-compact' : 'reset-confirm-dashboard'}
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter new password"
            className="w-full px-3.5 py-2 rounded-full text-xs liquid-glass-input"
          />
        </div>
      </div>

      {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
      {successMessage && (
        <p className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{successMessage}</span>
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-obsidian-pill px-5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
        >
          {isSubmitting ? 'Updating...' : 'Save New Password'}
        </button>
      </div>
    </form>
  );
};
