import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  PRESET_MEMBER_USERNAMES,
} from '../firebase';

export interface MemberAccount {
  id: string;
  username: string;
  displayName: string;
  role: 'member';
  status: 'active' | 'disabled';
  syncedInCloud: boolean;
}

const USERNAME_PATTERN = /^[a-z0-9._-]{2,32}$/;
const LOCAL_MEMBERS_KEY = 'cryptopulse_local_members_v1';

function buildDefaultPresetMembers(): MemberAccount[] {
  return PRESET_MEMBER_USERNAMES.map((preset) => ({
    id: preset,
    username: preset,
    displayName: preset,
    role: 'member',
    status: 'active',
    syncedInCloud: false,
  }));
}

function loadLocalMembers(): MemberAccount[] {
  if (typeof window === 'undefined') return buildDefaultPresetMembers();
  try {
    const raw = window.localStorage.getItem(LOCAL_MEMBERS_KEY);
    if (!raw) return buildDefaultPresetMembers();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return buildDefaultPresetMembers();
    }
    return parsed.filter(
      (item): item is MemberAccount =>
        item &&
        typeof item.id === 'string' &&
        typeof item.username === 'string' &&
        (item.status === 'active' || item.status === 'disabled')
    );
  } catch {
    return buildDefaultPresetMembers();
  }
}

function saveLocalMembers(list: MemberAccount[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_MEMBERS_KEY, JSON.stringify(list));
  } catch {
    // Injorojmë gabimet e localStorage
  }
}

interface UseMemberAccountsOptions {
  authReady: boolean;
  firebaseUserId: string | null;
  isAuthenticated: boolean;
}

/**
 * Menaxhon 5 llogaritë e gatshme të aplikacionit (airi, sayko, kz, pz, pa)
 * dhe çdo anëtar tjetër të shtuar nga Admini në Firestore (/members) ose lokalisht.
 */
export function useMemberAccounts({
  authReady,
  firebaseUserId,
  isAuthenticated,
}: UseMemberAccountsOptions) {
  const [cloudMembers, setCloudMembers] = useState<MemberAccount[]>([]);
  const [localMembers, setLocalMembers] = useState<MemberAccount[]>(() => loadLocalMembers());

  useEffect(() => {
    if (!authReady || !firebaseUserId) return;

    const membersPath = 'members';
    const q = query(
      collection(db, membersPath),
      where('visibility', '==', 'members'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: MemberAccount[] = snapshot.docs.map((snap) => {
          const data = snap.data();
          return {
            id: snap.id,
            username: String(data.username ?? snap.id),
            displayName: String(data.displayName ?? snap.id),
            role: 'member',
            status: data.status === 'disabled' ? 'disabled' : 'active',
            syncedInCloud: true,
          };
        });
        setCloudMembers(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, membersPath);
      }
    );

    return unsubscribe;
  }, [authReady, firebaseUserId]);

  // Kur është në Cloud: kombinon 5 llogaritë bazë me dokumentet e sinkronizuara në Firestore
  // Kur është në modalitet lokal: përdor listën lokale me 5 llogaritë + ndryshimet e Adminit
  const members = useMemo<MemberAccount[]>(() => {
    if (!firebaseUserId) {
      return localMembers;
    }

    const map = new Map<string, MemberAccount>();
    for (const preset of PRESET_MEMBER_USERNAMES) {
      map.set(preset, {
        id: preset,
        username: preset,
        displayName: preset,
        role: 'member',
        status: 'active',
        syncedInCloud: false,
      });
    }

    for (const docItem of cloudMembers) {
      map.set(docItem.username, docItem);
    }

    return Array.from(map.values());
  }, [firebaseUserId, cloudMembers, localMembers]);

  const unsyncedPresetCount = useMemo(
    () => (firebaseUserId ? members.filter((m) => !m.syncedInCloud).length : 0),
    [firebaseUserId, members]
  );

  // Sinkronizon 5 llogaritë bazë në Firestore me 1 veprim të qartë nga Admini
  const syncPresetMembersToCloud = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const missing = members.filter((m) => !m.syncedInCloud);
    if (missing.length === 0) return;

    const batch = writeBatch(db);
    for (const item of missing) {
      batch.set(doc(db, 'members', item.id), {
        username: item.username,
        displayName: item.displayName,
        role: 'member',
        status: 'active',
        visibility: 'members',
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'members');
    }
  }, [members]);

  const addMemberAccount = useCallback(
    async (rawUsername: string) => {
      if (!isAuthenticated) {
        throw new Error('Duhet të jesh i kyçur si Admin.');
      }

      const username = rawUsername.trim().toLowerCase();
      if (!USERNAME_PATTERN.test(username)) {
        throw new Error('Emri duhet të ketë 2–32 karaktere (shkronja të vogla ose numra).');
      }

      const memberId = username.replace(/[^a-z0-9_-]/g, '_');
      const uid = auth.currentUser?.uid;

      if (!uid) {
        setLocalMembers((prev) => {
          const exists = prev.some((m) => m.id === memberId || m.username === username);
          const next: MemberAccount[] = exists
            ? prev.map((m) =>
                m.id === memberId || m.username === username ? {...m, status: 'active'} : m
              )
            : [
                ...prev,
                {
                  id: memberId,
                  username,
                  displayName: username,
                  role: 'member',
                  status: 'active',
                  syncedInCloud: false,
                },
              ];
          saveLocalMembers(next);
          return next;
        });
        return;
      }

      const path = `members/${memberId}`;
      try {
        await setDoc(doc(db, 'members', memberId), {
          username,
          displayName: username,
          role: 'member',
          status: 'active',
          visibility: 'members',
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [isAuthenticated]
  );

  const toggleMemberStatus = useCallback(
    async (member: MemberAccount) => {
      const nextStatus = member.status === 'active' ? 'disabled' : 'active';
      const uid = auth.currentUser?.uid;

      if (!uid) {
        if (!isAuthenticated) return;
        setLocalMembers((prev) => {
          const next: MemberAccount[] = prev.map((m) =>
            m.id === member.id ? {...m, status: nextStatus} : m
          );
          saveLocalMembers(next);
          return next;
        });
        return;
      }

      const path = `members/${member.id}`;
      try {
        if (!member.syncedInCloud) {
          await setDoc(doc(db, 'members', member.id), {
            username: member.username,
            displayName: member.displayName,
            role: 'member',
            status: nextStatus,
            visibility: 'members',
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(doc(db, 'members', member.id), {
            status: nextStatus,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [isAuthenticated]
  );

  const deleteMemberAccount = useCallback(
    async (memberId: string) => {
      if (!auth.currentUser?.uid) {
        if (!isAuthenticated) return;
        setLocalMembers((prev) => {
          const next = prev.filter((m) => m.id !== memberId);
          saveLocalMembers(next);
          return next;
        });
        return;
      }

      const path = `members/${memberId}`;
      try {
        await deleteDoc(doc(db, 'members', memberId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [isAuthenticated]
  );

  return {
    members,
    unsyncedPresetCount,
    syncPresetMembersToCloud,
    addMemberAccount,
    toggleMemberStatus,
    deleteMemberAccount,
  };
}
