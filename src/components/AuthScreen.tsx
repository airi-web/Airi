import React, {useState} from 'react';
import {
  ArrowRight,
  ExternalLink,
  Lock,
  LogIn,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {useAuth} from '../context/AuthContext';
import {FIREBASE_PROJECT_ID, PRESET_MEMBER_USERNAMES} from '../firebase';

type AuthMode = 'login' | 'register' | 'admin';

/**
 * Ekrani fillestar i autentikimit (Login / Register / Admin) për CryptoPulse.
 * Punon menjëherë në iPhone, Android dhe Desktop:
 * - 1 klikim për 5 llogaritë e gatshme (airi, sayko, kz, pz, pa)
 * - Hyrje / Regjistrim me username + fjalëkalim
 * - Hyrje Admin me Google ose fjalëkalim personal
 */
export const AuthScreen: React.FC = () => {
  const {
    hasLocalAdminClaimed,
    signInWithGoogle,
    signInWithGoogleRedirect,
    loginWithCredentials,
    registerWithCredentials,
    quickEnterPresetMember,
    claimOrLoginLocalAdmin,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('login');
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [unauthorizedDomain, setUnauthorizedDomain] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPopupBlocked(false);
    setUnauthorizedDomain(false);
    setSubmitting(true);

    const result =
      mode === 'admin'
        ? await claimOrLoginLocalAdmin(password)
        : mode === 'login'
          ? await loginWithCredentials(usernameOrEmail, password)
          : await registerWithCredentials(usernameOrEmail, registerEmail, password);

    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? 'Ndodhi një gabim.');
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setPopupBlocked(false);
    setUnauthorizedDomain(false);
    setSubmitting(true);
    const result = await signInWithGoogle();
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? 'Hyrja me Google dështoi.');
      setPopupBlocked(Boolean(result.popupBlocked));
      setUnauthorizedDomain(Boolean(result.unauthorizedDomain));
    }
  };

  const handleGoogleRedirect = async () => {
    setError(null);
    setSubmitting(true);
    const result = await signInWithGoogleRedirect();
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? 'Hyrja direkte me Google dështoi.');
    }
  };

  const firebaseDomainsUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-8 text-[#f0f2f5]">
      <div className="w-full max-w-[440px]">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#14171f] border border-[#ff5500]/35 shadow-[0_0_28px_rgba(255,85,0,0.2)]"
            aria-hidden="true"
          >
            <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none">
              <path
                d="M4 17H9.5L12.5 9.5L16.5 23L20 13.5L22.5 17H28"
                stroke="#ff5500"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h1 className="mt-4 font-display text-3xl font-extrabold tracking-[-0.04em] text-white">
            CryptoPulse
          </h1>
          <p className="mt-1.5 text-sm text-white/50">
            Zgjidh llogarinë tënde, regjistrohu ose hyr si Admin.
          </p>
        </div>

        {/* Karta kryesore e autentikimit */}
        <div className="relative mt-6 rounded-2xl bg-[#101217] border border-white/[0.08] p-5 sm:p-6 shadow-2xl before:pointer-events-none before:absolute before:top-0 before:left-6 before:right-6 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/15 before:to-transparent">
          {/* 5 Llogaritë e Gatshme — hyrje e menjëhershme me 1 klikim */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-white/50">
                <Users className="h-3.5 w-3.5 text-[#ff5500]" aria-hidden="true" />
                <span>5 Llogaritë e Aplikacionit</span>
              </span>
              <span className="font-mono text-[10px] text-[#00e599]">Hyrje direkte</span>
            </div>
            <div className="mt-2.5 grid grid-cols-5 gap-1.5">
              {PRESET_MEMBER_USERNAMES.map((handle) => (
                <button
                  key={handle}
                  type="button"
                  onClick={() => quickEnterPresetMember(handle)}
                  className="flex min-h-[42px] flex-col items-center justify-center rounded-xl bg-[#14171f] border border-white/[0.08] px-1.5 py-2 font-mono text-xs font-bold text-white transition-all hover:border-[#ff5500] hover:bg-[#ff5500]/15 hover:text-[#ff5500] active:scale-[0.97] cursor-pointer"
                >
                  {handle}
                </button>
              ))}
            </div>
          </div>

          {/* Ndarësi */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/[0.08]" />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/35">
              Login · Register · Admin
            </span>
            <div className="h-px flex-1 bg-white/[0.08]" />
          </div>

          {/* Tab-et: Login / Register / Admin */}
          <div
            role="tablist"
            aria-label="Zgjidh mënyrën e hyrjes"
            className="grid grid-cols-3 gap-1 rounded-[10px] bg-[#14171f] border border-white/[0.08] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#ff5500] text-white'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Login</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-[#ff5500] text-white'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Register</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === 'admin'}
              onClick={() => {
                setMode('admin');
                setError(null);
                setPassword('');
              }}
              className={`inline-flex min-h-[38px] items-center justify-center gap-1 rounded-[7px] text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'admin'
                  ? 'bg-[#ff5500] text-white'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin</span>
            </button>
          </div>

          {/* Forma */}
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            {mode !== 'admin' ? (
              <>
                <div>
                  <label
                    htmlFor="auth-identifier"
                    className="block font-mono text-[11px] uppercase tracking-[0.1em] text-white/50"
                  >
                    {mode === 'login' ? 'Username ose Email' : 'Username i ri'}
                  </label>
                  <input
                    id="auth-identifier"
                    type="text"
                    autoComplete="username"
                    required
                    placeholder={mode === 'login' ? 'p.sh. airi' : 'p.sh. emri_yt'}
                    value={usernameOrEmail}
                    onChange={(e) => setUsernameOrEmail(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl bg-black/35 border border-white/[0.08] px-3.5 font-mono text-sm text-white placeholder:text-white/25 focus:border-[#ff5500] focus:outline-none"
                  />
                </div>

                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block font-mono text-[11px] uppercase tracking-[0.1em] text-white/50"
                    >
                      Email{' '}
                      <span className="normal-case tracking-normal text-white/35">
                        (opsionale)
                      </span>
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      placeholder="emri@gmail.com"
                      value={registerEmail}
                      onChange={(e) => setRegisterEmail(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl bg-black/35 border border-white/[0.08] px-3.5 text-sm text-white placeholder:text-white/25 focus:border-[#ff5500] focus:outline-none"
                    />
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-xl bg-[#14171f] border border-[#ff5500]/25 p-3.5">
                <p className="text-xs font-semibold text-white">
                  {hasLocalAdminClaimed
                    ? 'Hyrje si Admin'
                    : 'Vendos fjalëkalimin tënd të Adminit'}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/55">
                  {hasLocalAdminClaimed
                    ? 'Shkruaj fjalëkalimin që ke vendosur për Adminin, ose hyr me Google më poshtë për sinkronizim cloud.'
                    : 'Për herë të parë, zgjidh një fjalëkalim tëndin (min 6 karaktere) për të hapur panelin Admin, ose hyr direkt me Google.'}
                </p>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-password"
                className="block font-mono text-[11px] uppercase tracking-[0.1em] text-white/50"
              >
                {mode === 'admin' && !hasLocalAdminClaimed
                  ? 'Zgjidh Fjalëkalimin Admin'
                  : 'Fjalëkalimi'}
              </label>
              <div className="relative mt-1.5">
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  placeholder="Të paktën 6 karaktere"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 w-full rounded-xl bg-black/35 border border-white/[0.08] px-3.5 pr-10 text-sm text-white placeholder:text-white/25 focus:border-[#ff5500] focus:outline-none"
                />
                <Lock
                  className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30"
                  aria-hidden="true"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#ff3b57]/10 border border-[#ff3b57]/30 px-3.5 py-2.5 text-xs leading-relaxed text-[#ff3b57]"
              >
                <p>{error}</p>
                {popupBlocked && (
                  <button
                    type="button"
                    onClick={handleGoogleRedirect}
                    className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] font-bold text-white underline hover:text-[#ff5500] cursor-pointer"
                  >
                    <span>Hyr me Google pa popup</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
                {unauthorizedDomain && (
                  <a
                    href={firebaseDomainsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] font-bold text-white underline hover:text-[#ff5500]"
                  >
                    <span>Shto domenin te Firebase Authorized Domains</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center rounded-[10px] bg-[#ff5500] font-mono text-xs font-bold uppercase tracking-[0.06em] text-white shadow-[0_4px_18px_rgba(255,85,0,0.3)] transition-colors hover:bg-[#ff661a] active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              {submitting
                ? 'Duke hyrë…'
                : mode === 'admin'
                  ? hasLocalAdminClaimed
                    ? 'Hyr si Admin'
                    : 'Aktivizo & Hyr si Admin'
                  : mode === 'login'
                    ? 'Hyr në CryptoPulse'
                    : 'Krijo Llogarinë'}
            </button>
          </form>

          {/* Hyrja me Google për Firebase Cloud Sync */}
          <div className="mt-4 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleSignIn}
              className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] bg-white px-4 text-xs sm:text-sm font-semibold text-[#090a0d] transition-opacity hover:opacity-95 active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              <span>Hyr me Google (Cloud Sync)</span>
            </button>
          </div>
        </div>

        <p className="mt-5 text-center font-mono text-[0.7rem] tracking-[0.04em] text-white/35">
          Nuk është këshillë financiare. Tregtimi i crypto përmban rrezik të lartë.
        </p>
      </div>
    </div>
  );
};
