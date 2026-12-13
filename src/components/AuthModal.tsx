import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { Eye, EyeOff, KeyRound, Mail, X } from 'lucide-react';
import { appleProvider, auth, googleProvider } from '../firebase';

interface AuthModalProps {
  initialMode?: 'signin' | 'signup';
  onClose: () => void;
  onOpenLegal?: (section: 'privacy' | 'terms', currentMode: 'signin' | 'signup') => void;
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/popup-blocked':
      return 'Pop-up was blocked by your browser. Please allow pop-ups to continue.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider needs to be enabled in Firebase Authentication settings.';
    default:
      return err instanceof Error ? err.message : 'Unable to complete sign-in. Please try again.';
  }
}

export const AuthModal: React.FC<AuthModalProps> = ({
  initialMode = 'signin',
  onClose,
  onOpenLegal,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState<'email' | 'google' | 'apple' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const switchMode = (next: 'signin' | 'signup' | 'forgot') => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }

    setLoading('email');
    setError(null);
    setNotice(null);

    try {
      if (mode === 'forgot') {
        await sendPasswordResetEmail(auth, cleanEmail);
        setNotice('Password reset email sent. Check your inbox to choose a new password.');
      } else if (mode === 'signup') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setLoading(null);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Verification email best-effort
        }
        onClose();
      } else {
        await signInWithEmailAndPassword(auth, cleanEmail, password);
        onClose();
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoading(null);
    }
  };

  const handleOAuth = async (providerType: 'google' | 'apple') => {
    setLoading(providerType);
    setError(null);
    setNotice(null);
    try {
      const provider = providerType === 'apple' ? appleProvider : googleProvider;
      await signInWithPopup(auth, provider);
      onClose();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setError(mapFirebaseAuthError(err));
      }
    } finally {
      setLoading(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account Authentication"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#161A23] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Row: Segmented Sign In / Sign Up Tabs + Close Button */}
        <div className="flex items-center justify-between gap-4">
          <div className="inline-flex items-center p-1 rounded-lg bg-[#F3F1EC] dark:bg-[#222731]">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                mode === 'signin' || mode === 'forgot'
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-[#57534E] dark:text-[#D1D5DB] hover:text-[#1C1917] dark:hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                mode === 'signup'
                  ? 'bg-[#2563EB] text-white shadow-xs'
                  : 'text-[#57534E] dark:text-[#D1D5DB] hover:text-[#1C1917] dark:hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close authentication modal"
            className="p-1.5 rounded-lg text-[#78716C] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-white hover:bg-[#F3F1EC] dark:hover:bg-[#222731] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleEmailSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-[#1C1917] dark:text-[#E5E7EB] mb-1.5"
            >
              Email
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-[#78716C] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#FAF9F7] dark:bg-[#11141A] border border-[#D6D3CD] dark:border-[#323846] rounded-lg text-[#1C1917] dark:text-[#F5F5F4] placeholder:text-[#A8A29E] dark:placeholder:text-[#6B7280] focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-[#1C1917] dark:text-[#E5E7EB]"
                >
                  Password
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => switchMode('forgot')}
                    className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <KeyRound
                  className="w-4 h-4 text-[#78716C] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 text-sm bg-[#FAF9F7] dark:bg-[#11141A] border border-[#D6D3CD] dark:border-[#323846] rounded-lg text-[#1C1917] dark:text-[#F5F5F4] placeholder:text-[#A8A29E] dark:placeholder:text-[#6B7280] focus:outline-none focus:border-[#2563EB]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#78716C] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-white"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs font-medium text-[#BE123C] dark:text-[#FB7185] bg-[#FFF1F2] dark:bg-[#4C0519]/40 border border-[#FECDD3] dark:border-[#9F1239]/50 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {notice && (
            <p className="text-xs font-medium text-[#065F46] dark:text-[#6EE7B7] bg-[#ECFDF5] dark:bg-[#064E3B]/40 border border-[#A7F3D0] dark:border-[#059669]/50 rounded-lg px-3 py-2">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={loading !== null}
            className="w-full py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 rounded-lg transition-colors"
          >
            {loading === 'email'
              ? 'Please wait...'
              : mode === 'forgot'
                ? 'Send Reset Link'
                : mode === 'signup'
                  ? 'Sign Up'
                  : 'Sign In'}
          </button>

          <div className="text-center text-xs">
            {mode === 'forgot' ? (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
              >
                Back to Sign In
              </button>
            ) : mode === 'signin' ? (
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className="font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
              >
                New account? Sign up
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
              >
                Already have an account? Sign in
              </button>
            )}
          </div>
        </form>

        {/* OAuth Divider */}
        <div className="relative flex items-center justify-center pt-1">
          <div className="w-full border-t border-[#E5E2DC] dark:border-[#2B303B]" />
          <span className="px-3 text-[11px] font-medium text-[#78716C] dark:text-[#9CA3AF] bg-white dark:bg-[#161A23] whitespace-nowrap">
            Or Continue With OAuth
          </span>
          <div className="w-full border-t border-[#E5E2DC] dark:border-[#2B303B]" />
        </div>

        {/* OAuth Buttons: Apple & Google */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={loading !== null}
            onClick={() => handleOAuth('apple')}
            className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold flex items-center justify-center gap-2.5 bg-[#1C1917] text-white hover:bg-black dark:bg-white dark:text-[#111827] dark:hover:bg-[#F3F4F6] disabled:opacity-60 transition-colors"
          >
            <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
            </svg>
            <span>
              {loading === 'apple'
                ? 'Connecting Apple...'
                : mode === 'signup'
                  ? 'Sign up with Apple'
                  : 'Sign in with Apple'}
            </span>
          </button>

          <button
            type="button"
            disabled={loading !== null}
            onClick={() => handleOAuth('google')}
            className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold flex items-center justify-center gap-2.5 bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] text-[#1C1917] dark:text-[#F5F5F4] hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] disabled:opacity-60 transition-colors"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.49 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5 12 5z"
              />
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.71 2.88c2.16-2 3.71-4.94 3.71-8.7z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="#34A853"
                d="M12 23c3.24 0 5.95-1.08 7.93-2.91l-3.71-2.88c-1.08.72-2.45 1.16-4.22 1.16-2.86 0-5.29-1.93-6.16-4.53l-3.66 2.84C3.99 20.53 7.7 23 12 23z"
              />
            </svg>
            <span>
              {loading === 'google'
                ? 'Connecting Google...'
                : mode === 'signup'
                  ? 'Sign up with Google'
                  : 'Sign in with Google'}
            </span>
          </button>
        </div>

        {/* Footer Terms */}
        <div className="pt-1 text-center text-[11px] text-[#78716C] dark:text-[#9CA3AF] leading-relaxed">
          By continuing, you agree to Lattice&apos;s{' '}
          <a
            href="?page=terms"
            onClick={(e) => {
              e.preventDefault();
              const authReturn = mode === 'signup' ? 'signup' : 'signin';
              if (onOpenLegal) {
                onOpenLegal('terms', authReturn);
              }
            }}
            className="text-[#2563EB] dark:text-[#60A5FA] hover:underline font-medium cursor-pointer"
          >
            Terms &amp; Conditions
          </a>{' '}
          and{' '}
          <a
            href="?page=privacy"
            onClick={(e) => {
              e.preventDefault();
              const authReturn = mode === 'signup' ? 'signup' : 'signin';
              if (onOpenLegal) {
                onOpenLegal('privacy', authReturn);
              }
            }}
            className="text-[#2563EB] dark:text-[#60A5FA] hover:underline font-medium cursor-pointer"
          >
            Privacy Policy
          </a>
          .
        </div>
      </div>
    </div>
  );
};
