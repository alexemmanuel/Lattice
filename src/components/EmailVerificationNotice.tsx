import React, { useState } from 'react';
import { sendEmailVerification, User } from 'firebase/auth';

interface EmailVerificationNoticeProps {
  user: User;
  onVerified?: () => void;
}

export const EmailVerificationNotice: React.FC<EmailVerificationNoticeProps> = ({
  user,
  onVerified,
}) => {
  const [sent, setSent] = useState(false);
  const [checking, setChecking] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (user.emailVerified) return null;

  return (
    <div className="p-3 rounded-xl bg-[#FFFBEB] dark:bg-[#78350F]/35 border border-[#F59E0B]/40 text-xs text-[#92400E] dark:text-[#FCD34D] space-y-2">
      <p className="font-medium">
        Verify your email ({user.email}) before posting scores to the global leaderboard.
      </p>
      {err && <p className="text-[#BE123C] dark:text-[#FB7185]">{err}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={async () => {
            setErr(null);
            try {
              await sendEmailVerification(user);
              setSent(true);
            } catch {
              setErr('Please wait a moment before requesting another verification email.');
            }
          }}
          className="px-2.5 py-1 rounded-md bg-white dark:bg-[#1E222B] border border-[#D97706]/40 text-[#92400E] dark:text-[#FCD34D] font-semibold hover:bg-[#FEF3C7] dark:hover:bg-[#78350F]/60 transition-colors"
        >
          {sent ? 'Verification Email Sent' : 'Resend Verification Link'}
        </button>
        <button
          type="button"
          disabled={checking}
          onClick={async () => {
            setChecking(true);
            setErr(null);
            try {
              await user.reload();
              if (user.emailVerified) {
                onVerified?.();
              } else {
                setErr('Not verified yet. Click the link in your inbox, then refresh.');
              }
            } finally {
              setChecking(false);
            }
          }}
          className="px-2.5 py-1 rounded-md bg-[#D97706] text-white font-semibold hover:bg-[#B45309] disabled:opacity-60 transition-colors"
        >
          {checking ? 'Checking...' : "I've Verified · Refresh"}
        </button>
      </div>
    </div>
  );
};
