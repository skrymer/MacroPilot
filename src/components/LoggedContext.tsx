import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import type { Entry } from '@/domain/entry';

/** What was logged last, under the name it was logged by: the form says it and Log shows it. */
export type Logged = { name: string; entry: Entry };

type LoggedState = [Logged | undefined, (logged: Logged | undefined) => void];

const LoggedContext = createContext<LoggedState | null>(null);

/** How many entries have been corrected, and the way to say one was: Today reads again when it grows. */
type CorrectedState = [number, () => void];

const CorrectedContext = createContext<CorrectedState | null>(null);

export function LoggedProvider({ children }: { children: ReactNode }) {
  const [logged, setLogged] = useState<Logged>();
  const [count, setCount] = useState(0);
  const corrected = useMemo<CorrectedState>(
    () => [count, () => setCount((was) => was + 1)],
    [count],
  );
  return (
    <LoggedContext.Provider value={[logged, setLogged]}>
      <CorrectedContext.Provider value={corrected}>{children}</CorrectedContext.Provider>
    </LoggedContext.Provider>
  );
}

export function useCorrected(): CorrectedState {
  const state = useContext(CorrectedContext);
  if (state === null) throw new Error('useCorrected needs a LoggedProvider');
  return state;
}

export function useLogged(): LoggedState {
  const state = useContext(LoggedContext);
  if (state === null) throw new Error('useLogged needs a LoggedProvider');
  return state;
}
