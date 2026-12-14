import {useEffect, useMemo, useState} from 'react';

interface ReferralRegistry {
  // referrerUsername -> array of unique invited usernames
  invitesByReferrer: Record<string, string[]>;
  // invitedUsername -> referrerUsername
  referredByMap: Record<string, string>;
}

const REGISTRY_KEY = 'cryptopulse_referrals_v1';
const PENDING_REF_KEY = 'cryptopulse_pending_ref_v1';
const USERNAME_PATTERN = /^[a-z0-9._-]{2,32}$/;

function loadRegistry(): ReferralRegistry {
  if (typeof window === 'undefined') {
    return {invitesByReferrer: {}, referredByMap: {}};
  }
  try {
    const raw = window.localStorage.getItem(REGISTRY_KEY);
    if (!raw) return {invitesByReferrer: {}, referredByMap: {}};
    const parsed = JSON.parse(raw) as Partial<ReferralRegistry>;
    return {
      invitesByReferrer:
        parsed.invitesByReferrer && typeof parsed.invitesByReferrer === 'object'
          ? parsed.invitesByReferrer
          : {},
      referredByMap:
        parsed.referredByMap && typeof parsed.referredByMap === 'object'
          ? parsed.referredByMap
          : {},
    };
  } catch {
    return {invitesByReferrer: {}, referredByMap: {}};
  }
}

function saveRegistry(registry: ReferralRegistry): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REGISTRY_KEY, JSON.stringify(registry));
  } catch {
    // Injorojmë gabimet e localStorage
  }
}

/**
 * Kap parametrin ?ref=USERNAME nga URL-ja sapo hapet aplikacioni,
 * regjistron ftesën pa dublikime dhe gjeneron linkun personal të ftesës.
 */
export function useReferral(username: string) {
  const normalizedUser = username.trim().toLowerCase().replace(/\s+/g, '_');
  const [registry, setRegistry] = useState<ReferralRegistry>(() => loadRegistry());

  // 1. Lexon ?ref=USERNAME nga URL-ja dhe e ruan përkohësisht derisa përdoruesi të kyçet
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get('ref')?.trim().toLowerCase() ?? '';
      if (USERNAME_PATTERN.test(ref)) {
        window.localStorage.setItem(PENDING_REF_KEY, ref);
      }
    } catch {
      // Injoro
    }
  }, []);

  // 2. Kur përdoruesi hyn në llogari, lidh ftesën nëse ka ardhur me ?ref= (pa vetë-ftesë)
  useEffect(() => {
    if (typeof window === 'undefined' || !normalizedUser) return;
    const pendingRef = window.localStorage.getItem(PENDING_REF_KEY)?.trim().toLowerCase();
    if (!pendingRef || pendingRef === normalizedUser || !USERNAME_PATTERN.test(pendingRef)) {
      return;
    }

    const current = loadRegistry();
    if (current.referredByMap[normalizedUser]) {
      window.localStorage.removeItem(PENDING_REF_KEY);
      return;
    }

    const existingList = current.invitesByReferrer[pendingRef] ?? [];
    const nextList = existingList.includes(normalizedUser)
      ? existingList
      : [...existingList, normalizedUser];

    const nextRegistry: ReferralRegistry = {
      invitesByReferrer: {
        ...current.invitesByReferrer,
        [pendingRef]: nextList,
      },
      referredByMap: {
        ...current.referredByMap,
        [normalizedUser]: pendingRef,
      },
    };

    saveRegistry(nextRegistry);
    setRegistry(nextRegistry);
    window.localStorage.removeItem(PENDING_REF_KEY);
  }, [normalizedUser]);

  const invitedUsers = useMemo(
    () => (normalizedUser ? registry.invitesByReferrer[normalizedUser] ?? [] : []),
    [registry, normalizedUser]
  );

  const invitedCount = invitedUsers.length;
  const isVip = invitedCount >= 3;
  const referredBy = normalizedUser ? registry.referredByMap[normalizedUser] ?? null : null;

  const inviteUrl = useMemo(() => {
    if (typeof window === 'undefined' || !normalizedUser) return '';
    return `${window.location.origin}/?ref=${encodeURIComponent(normalizedUser)}`;
  }, [normalizedUser]);

  return {
    inviteUrl,
    invitedUsers,
    invitedCount,
    isVip,
    referredBy,
  };
}
