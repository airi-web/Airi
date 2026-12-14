import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {doc, getDoc, serverTimestamp, setDoc} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  PRESET_MEMBER_USERNAMES,
} from '../firebase';

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  errorCode?: string;
  popupBlocked?: boolean;
  unauthorizedDomain?: boolean;
  providerDisabled?: boolean;
}

export interface LocalUserProfile {
  username: string;
  role: 'admin' | 'member';
}

interface StoredLocalCredential {
  username: string;
  role: 'admin' | 'member';
  saltHex: string;
  hashHex: string;
  createdAt: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  localUser: LocalUserProfile | null;
  isAuthenticated: boolean;
  isCloudSynced: boolean;
  authReady: boolean;
  isAdmin: boolean;
  hasLocalAdminClaimed: boolean;
  displayUsername: string;
  signInWithGoogle: () => Promise<AuthActionResult>;
  signInWithGoogleRedirect: () => Promise<AuthActionResult>;
  loginWithCredentials: (identifier: string, password: string) => Promise<AuthActionResult>;
  registerWithCredentials: (
    username: string,
    emailInput: string,
    password: string
  ) => Promise<AuthActionResult>;
  quickEnterPresetMember: (username: string) => void;
  claimOrLoginLocalAdmin: (password: string) => Promise<AuthActionResult>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const USERNAME_REGEX = /^[a-z0-9._-]{2,32}$/;
const LOCAL_ACCOUNTS_KEY = 'cryptopulse_local_accounts_v1';
const ACTIVE_LOCAL_PROFILE_KEY = 'cryptopulse_active_profile_v1';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function deriveSaltedHash(password: string, saltHex?: string): Promise<{
  saltHex: string;
  hashHex: string;
}> {
  const saltBytes = saltHex
    ? fromHex(saltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  const usedSaltHex = saltHex ?? toHex(saltBytes);
  const enc = new TextEncoder();

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes.buffer as ArrayBuffer,
        iterations: 100000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return {saltHex: usedSaltHex, hashHex: toHex(new Uint8Array(derived))};
  }

  // Fallback i pastër në mjedise jo-HTTPS të testimit lokal
  const combined = enc.encode(`${usedSaltHex}:${password}`);
  let h1 = 0x811c9dc5;
  for (let i = 0; i < combined.length; i++) {
    h1 ^= combined[i];
    h1 = Math.imul(h1, 0x01000193);
  }
  return {saltHex: usedSaltHex, hashHex: (h1 >>> 0).toString(16).padStart(8, '0')};
}

function loadLocalCredentials(): Record<string, StoredLocalCredential> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalCredentials(map: Record<string, StoredLocalCredential>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(map));
  } catch {
    // Injorojmë gabimet e localStorage
  }
}

function loadActiveLocalProfile(): LocalUserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_LOCAL_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalUserProfile>;
    if (
      typeof parsed?.username === 'string' &&
      (parsed.role === 'admin' || parsed.role === 'member')
    ) {
      return {username: parsed.username, role: parsed.role};
    }
    return null;
  } catch {
    return null;
  }
}

function saveActiveLocalProfile(profile: LocalUserProfile | null) {
  if (typeof window === 'undefined') return;
  try {
    if (!profile) {
      window.localStorage.removeItem(ACTIVE_LOCAL_PROFILE_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_LOCAL_PROFILE_KEY, JSON.stringify(profile));
    }
  } catch {
    // Injorojmë gabimet e localStorage
  }
}

function resolveAuthEmail(identifier: string): string {
  const trimmed = identifier.trim().toLowerCase();
  if (trimmed.includes('@')) return trimmed;
  const sanitized = trimmed.replace(/[^a-z0-9._-]/g, '');
  return `${sanitized}@cryptopulse.app`;
}

function extractUsername(user: User): string {
  if (user.displayName && user.displayName.trim().length > 0) {
    return user.displayName.trim();
  }
  if (user.email) {
    return user.email.split('@')[0];
  }
  return 'përdorues';
}

function sanitizeUsernameForFirestore(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 32);
  return cleaned.length >= 2 ? cleaned : `user_${cleaned || 'cp'}`;
}

function translateAuthError(error: unknown): AuthActionResult {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as {code?: string}).code)
      : '';

  switch (code) {
    case 'auth/operation-not-allowed':
      return {
        ok: false,
        errorCode: code,
        providerDisabled: true,
        error: 'Hyrja me Email/Password nuk është aktivizuar ende në Firebase Console.',
      };
    case 'auth/popup-blocked':
    case 'auth/cancelled-popup-request':
    case 'auth/operation-not-supported-in-this-environment':
      return {
        ok: false,
        errorCode: code,
        popupBlocked: true,
        error:
          'Shfletuesi bllokoi dritaren e Google. Prek butonin më poshtë për hyrje direkte pa popup.',
      };
    case 'auth/unauthorized-domain':
      return {
        ok: false,
        errorCode: code,
        unauthorizedDomain: true,
        error: `Ky domen (${window.location.hostname}) nuk është shtuar ende te Authorized Domains në Firebase Console.`,
      };
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return {
        ok: false,
        errorCode: code,
        error:
          'Emri ose fjalëkalimi nuk është i saktë. Nëse është hera e parë, përdor tab-in Regjistrim.',
      };
    case 'auth/email-already-in-use':
      return {
        ok: false,
        errorCode: code,
        error: 'Kjo llogari ekziston tashmë. Kalo te tab-i Hyrje për t’u kyçur.',
      };
    case 'auth/weak-password':
      return {
        ok: false,
        errorCode: code,
        error: 'Fjalëkalimi duhet të ketë të paktën 6 karaktere.',
      };
    case 'auth/invalid-email':
      return {
        ok: false,
        errorCode: code,
        error: 'Shkruaj një username të vlefshëm ose një email të saktë.',
      };
    case 'auth/popup-closed-by-user':
      return {
        ok: false,
        errorCode: code,
        popupBlocked: true,
        error: 'Dritarja e Google u mbyll. Provo sërish ose përdor hyrjen direkte pa popup.',
      };
    case 'auth/too-many-requests':
      return {
        ok: false,
        errorCode: code,
        error: 'Shumë tentativa të njëpasnjëshme. Provo sërish pas pak minutash.',
      };
    default:
      return {
        ok: false,
        errorCode: code || undefined,
        error: code
          ? `Autentikimi dështoi (${code}). Provo hyrjen lokale ose me Google pa popup.`
          : 'Nuk u arrit autentikimi. Kontrollo lidhjen dhe provo sërish.',
      };
  }
}

export const AuthProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [localUser, setLocalUser] = useState<LocalUserProfile | null>(() =>
    loadActiveLocalProfile()
  );
  const [hasLocalAdminClaimed, setHasLocalAdminClaimed] = useState<boolean>(() =>
    Boolean(loadLocalCredentials()['__admin__'])
  );
  const [authReady, setAuthReady] = useState(false);
  const [firebaseIsAdmin, setFirebaseIsAdmin] = useState(false);

  // Mbështet rikthimin nga signInWithRedirect në iPhone / Safari
  useEffect(() => {
    getRedirectResult(auth).catch(() => {
      // Injoro nëse nuk ka redirect aktiv
    });
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      try {
        setFirebaseUser(currentUser);

        if (!currentUser) {
          setFirebaseIsAdmin(false);
          return;
        }

        // Pastron profilin lokal nëse përdoruesi hyri me Firebase Cloud
        setLocalUser(null);
        saveActiveLocalProfile(null);

        let adminStatus =
          currentUser.email?.toLowerCase() === ADMIN_EMAIL && currentUser.emailVerified;

        if (!adminStatus) {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
            adminStatus = adminSnap.exists();
          } catch {
            adminStatus = false;
          }
        }
        setFirebaseIsAdmin(adminStatus);

        if (currentUser.emailVerified) {
          try {
            const userRef = doc(db, 'users', currentUser.uid);
            const snap = await getDoc(userRef);
            if (!snap.exists()) {
              const rawName = extractUsername(currentUser);
              await setDoc(userRef, {
                uid: currentUser.uid,
                username: sanitizeUsernameForFirestore(rawName),
                displayName: rawName.slice(0, 60),
                role: 'member',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          } catch {
            // Mos blloko hyrjen e përdoruesit nëse profili nuk u sinkronizua menjëherë
          }
        }
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    try {
      await signInWithPopup(auth, googleProvider);
      return {ok: true};
    } catch (error) {
      return translateAuthError(error);
    }
  }, []);

  const signInWithGoogleRedirect = useCallback(async (): Promise<AuthActionResult> => {
    try {
      await signInWithRedirect(auth, googleProvider);
      return {ok: true};
    } catch (error) {
      return translateAuthError(error);
    }
  }, []);

  // Hyrje me username/email + fjalëkalim (Firebase Cloud me fallback lokal automatik)
  const loginWithCredentials = useCallback(
    async (identifier: string, password: string): Promise<AuthActionResult> => {
      const cleaned = identifier.trim().toLowerCase();
      if (!cleaned || !password) {
        return {ok: false, error: 'Plotëso emrin dhe fjalëkalimin.'};
      }

      // 1. Provo Firebase Auth nëse Email/Password është aktivizuar
      try {
        const email = resolveAuthEmail(cleaned);
        await signInWithEmailAndPassword(auth, email, password);
        return {ok: true};
      } catch (error) {
        const translated = translateAuthError(error);
        // Nëse Email/Password nuk është aktivizuar ende në Firebase Console, kontrollo llogaritë lokale
        if (!translated.providerDisabled) {
          // Kontrollo nëse llogaria ekziston lokalisht
          const localCreds = loadLocalCredentials();
          const usernameKey = cleaned.includes('@') ? cleaned.split('@')[0] : cleaned;
          const record = localCreds[usernameKey];
          if (!record) {
            return translated;
          }
          const check = await deriveSaltedHash(password, record.saltHex);
          if (check.hashHex === record.hashHex) {
            const profile: LocalUserProfile = {
              username: record.username,
              role: record.role,
            };
            setLocalUser(profile);
            saveActiveLocalProfile(profile);
            return {ok: true};
          }
          return {ok: false, error: 'Fjalëkalimi nuk është i saktë.'};
        }

        // Fallback lokal i sigurt kur Firebase Email/Password nuk është aktivizuar ende
        const usernameKey = cleaned.includes('@') ? cleaned.split('@')[0] : cleaned;
        const localCreds = loadLocalCredentials();
        const existingRecord = localCreds[usernameKey];

        if (existingRecord) {
          const check = await deriveSaltedHash(password, existingRecord.saltHex);
          if (check.hashHex !== existingRecord.hashHex) {
            return {ok: false, error: 'Fjalëkalimi nuk është i saktë për këtë llogari.'};
          }
          const profile: LocalUserProfile = {
            username: existingRecord.username,
            role: existingRecord.role,
          };
          setLocalUser(profile);
          saveActiveLocalProfile(profile);
          return {ok: true};
        }

        // Nëse është një nga 5 llogaritë e gatshme (airi, sayko, kz, pz, pa), aktivizoje direkt herën e parë
        if (
          (PRESET_MEMBER_USERNAMES as readonly string[]).includes(usernameKey) &&
          password.length >= 6
        ) {
          const {saltHex, hashHex} = await deriveSaltedHash(password);
          localCreds[usernameKey] = {
            username: usernameKey,
            role: 'member',
            saltHex,
            hashHex,
            createdAt: new Date().toISOString(),
          };
          saveLocalCredentials(localCreds);
          const profile: LocalUserProfile = {username: usernameKey, role: 'member'};
          setLocalUser(profile);
          saveActiveLocalProfile(profile);
          return {ok: true};
        }

        return {
          ok: false,
          error:
            'Kjo llogari nuk është regjistruar ende. Kalo te tab-i Regjistrim ose zgjidh një nga 5 llogaritë (airi, sayko, kz, pz, pa).',
        };
      }
    },
    []
  );

  const registerWithCredentials = useCallback(
    async (
      usernameInput: string,
      emailInput: string,
      password: string
    ): Promise<AuthActionResult> => {
      const normalizedUsername = usernameInput.trim().toLowerCase();
      if (!USERNAME_REGEX.test(normalizedUsername)) {
        return {
          ok: false,
          error:
            'Username duhet të ketë 2–32 karaktere (shkronja të vogla, numra, pika ose viza).',
        };
      }
      if (password.length < 6) {
        return {ok: false, error: 'Fjalëkalimi duhet të ketë të paktën 6 karaktere.'};
      }

      const email = emailInput.trim()
        ? emailInput.trim().toLowerCase()
        : `${normalizedUsername}@cryptopulse.app`;

      try {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(credential.user, {displayName: normalizedUsername});
        return {ok: true};
      } catch (error) {
        const translated = translateAuthError(error);
        if (!translated.providerDisabled) {
          return translated;
        }

        // Regjistrim lokal i menjëhershëm me PBKDF2 kur Firebase Email/Password s'është aktivizuar ende
        const localCreds = loadLocalCredentials();
        if (localCreds[normalizedUsername]) {
          return {
            ok: false,
            error: 'Ky username ekziston tashmë. Kalo te tab-i Hyrje për t’u kyçur.',
          };
        }

        const {saltHex, hashHex} = await deriveSaltedHash(password);
        localCreds[normalizedUsername] = {
          username: normalizedUsername,
          role: 'member',
          saltHex,
          hashHex,
          createdAt: new Date().toISOString(),
        };
        saveLocalCredentials(localCreds);

        const profile: LocalUserProfile = {
          username: normalizedUsername,
          role: 'member',
        };
        setLocalUser(profile);
        saveActiveLocalProfile(profile);
        return {ok: true};
      }
    },
    []
  );

  // Hyrje e shpejtë me 1 klikim për 5 llogaritë e gatshme (airi, sayko, kz, pz, pa)
  const quickEnterPresetMember = useCallback((username: string) => {
    const clean = username.trim().toLowerCase();
    if (!(PRESET_MEMBER_USERNAMES as readonly string[]).includes(clean)) return;
    const profile: LocalUserProfile = {username: clean, role: 'member'};
    setLocalUser(profile);
    saveActiveLocalProfile(profile);
  }, []);

  // Hyrje/konfigurim fillestar i Adminit në pajisje (pa fjalëkalim të koduar)
  const claimOrLoginLocalAdmin = useCallback(
    async (password: string): Promise<AuthActionResult> => {
      if (password.length < 6) {
        return {ok: false, error: 'Fjalëkalimi i Adminit duhet të ketë të paktën 6 karaktere.'};
      }

      const localCreds = loadLocalCredentials();
      const existingAdmin = localCreds['__admin__'];

      if (!existingAdmin) {
        // Konfigurimi i parë i fjalëkalimit të Adminit nga vetë pronari
        const {saltHex, hashHex} = await deriveSaltedHash(password);
        localCreds['__admin__'] = {
          username: 'admin',
          role: 'admin',
          saltHex,
          hashHex,
          createdAt: new Date().toISOString(),
        };
        saveLocalCredentials(localCreds);
        setHasLocalAdminClaimed(true);
        const profile: LocalUserProfile = {username: 'admin', role: 'admin'};
        setLocalUser(profile);
        saveActiveLocalProfile(profile);
        return {ok: true};
      }

      const check = await deriveSaltedHash(password, existingAdmin.saltHex);
      if (check.hashHex !== existingAdmin.hashHex) {
        return {ok: false, error: 'Fjalëkalimi i Adminit nuk është i saktë.'};
      }

      const profile: LocalUserProfile = {username: 'admin', role: 'admin'};
      setLocalUser(profile);
      saveActiveLocalProfile(profile);
      return {ok: true};
    },
    []
  );

  const logout = useCallback(async () => {
    setLocalUser(null);
    saveActiveLocalProfile(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, []);

  const isAuthenticated = Boolean(firebaseUser || localUser);
  const isCloudSynced = Boolean(firebaseUser);
  const isAdmin = firebaseUser ? firebaseIsAdmin : localUser?.role === 'admin';
  const displayUsername = firebaseUser
    ? extractUsername(firebaseUser)
    : localUser?.username ?? '';

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      localUser,
      isAuthenticated,
      isCloudSynced,
      authReady,
      isAdmin,
      hasLocalAdminClaimed,
      displayUsername,
      signInWithGoogle,
      signInWithGoogleRedirect,
      loginWithCredentials,
      registerWithCredentials,
      quickEnterPresetMember,
      claimOrLoginLocalAdmin,
      logout,
    }),
    [
      firebaseUser,
      localUser,
      isAuthenticated,
      isCloudSynced,
      authReady,
      isAdmin,
      hasLocalAdminClaimed,
      displayUsername,
      signInWithGoogle,
      signInWithGoogleRedirect,
      loginWithCredentials,
      registerWithCredentials,
      quickEnterPresetMember,
      claimOrLoginLocalAdmin,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
