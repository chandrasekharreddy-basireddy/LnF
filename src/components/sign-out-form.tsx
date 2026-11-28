'use client';

import { useEffect, useRef } from 'react';
import { signOut } from '@/lib/actions/auth';

/**
 * Signing out on a shared counter machine must not leave the previous person's
 * offline desk sheet in this browser. The sheet is localStorage only, so the
 * clear has to happen here — a server action cannot reach it.
 */
export function SignOutForm({ sheetKey = 'lnf-desk-sheet' }: { sheetKey?: string }) {
  const endpointRef = useRef<HTMLInputElement | null>(null);

  // the server cannot see this browser's push subscription; read it here so the
  // action can drop exactly this device and leave the person's phone alone
  useEffect(() => {
    let cancelled = false;
    navigator.serviceWorker?.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => {
        if (!cancelled && subscription && endpointRef.current) {
          endpointRef.current.value = subscription.endpoint;
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  return (
    <form
      action={signOut}
      onSubmit={() => {
        try {
          window.localStorage.removeItem(sheetKey);
          window.localStorage.removeItem(`${sheetKey}-changed`);
        } catch {
          // a browser with storage disabled has nothing to clear
        }
      }}
    >
      <input ref={endpointRef} type="hidden" name="endpoint" defaultValue="" />
      <button className="btn btn-secondary btn-sm" type="submit">
        Sign out
      </button>
    </form>
  );
}
