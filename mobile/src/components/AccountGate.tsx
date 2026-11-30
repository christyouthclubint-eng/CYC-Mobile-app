import React, { createContext, ReactNode, useCallback, useContext, useState } from 'react';

import { useAuth } from '../lib/auth';
import { go } from '../lib/nav';
import { Dialog } from './overlays';

type Reason = { title: string; text: string };

const GateContext = createContext<(reason?: Partial<Reason>) => boolean>(() => true);

const DEFAULT: Reason = {
  title: 'Create a free account',
  text: 'Save sermons, join your chapter, chat, take courses and earn certificates. It takes a minute.',
};

/**
 * Guests can look around, but personal things (saving, joining, courses,
 * chat, giving) need an account. `requireAccount()` returns true for
 * members; for guests it explains why and returns false.
 */
export function AccountGateProvider({ children }: { children: ReactNode }) {
  const { isGuest, leaveGuest } = useAuth();
  const [reason, setReason] = useState<Reason | null>(null);

  const require = useCallback(
    (r?: Partial<Reason>) => {
      if (!isGuest) return true;
      setReason({ ...DEFAULT, ...r });
      return false;
    },
    [isGuest],
  );

  return (
    <GateContext.Provider value={require}>
      {children}
      <Dialog
        visible={Boolean(reason)}
        icon="person-add-outline"
        tone="red"
        title={reason?.title ?? ''}
        body={reason?.text ?? ''}
        confirmLabel="Create account"
        cancelLabel="Not now"
        onCancel={() => setReason(null)}
        onConfirm={() => {
          setReason(null);
          leaveGuest();
          // Land on Create account rather than Welcome.
          setTimeout(() => go('SignUp'), 80);
        }}
      />
    </GateContext.Provider>
  );
}

export function useAccountGate() {
  return useContext(GateContext);
}
