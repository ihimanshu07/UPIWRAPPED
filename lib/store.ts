import { create } from 'zustand';
import type { GoogleProfile } from './auth';
import type { CsvLoad } from './parsers';
import type { DataSource, Transaction } from './types';

/**
 * In-memory only. Deliberately no `persist` middleware, no localStorage,
 * no sessionStorage: a refresh must wipe every trace of the user's statement.
 */

export type AppStatus = 'idle' | 'parsing' | 'mapping' | 'ready' | 'error';

interface AppState {
  /** Null until the user signs in or chooses to continue without an account. */
  user: GoogleProfile | null;
  /** True once the gate is passed, by signing in OR by skipping it. */
  entered: boolean;

  status: AppStatus;
  /** 0..1 while parsing, drives the thin progress line on the upload screen. */
  progress: number;
  source: DataSource | null;
  transactions: Transaction[];
  error: string | null;
  /** Rows waiting on the column-mapping screen, when no adapter matched. */
  pendingCsv: CsvLoad | null;
  /** Blurs/masks every rupee value, including in exported images. */
  hideAmounts: boolean;
  /** How many rows the parser had to skip, surfaced on the summary card. */
  skippedRows: number;

  signIn: (user: GoogleProfile) => void;
  continueWithoutAccount: () => void;
  signOut: () => void;

  startParsing: (source: DataSource) => void;
  setProgress: (progress: number) => void;
  setTransactions: (
    transactions: Transaction[],
    source: DataSource,
    skippedRows?: number,
  ) => void;
  needsMapping: (load: CsvLoad, source: DataSource) => void;
  setError: (message: string) => void;
  toggleHideAmounts: () => void;
  reset: () => void;
}

const initial = {
  status: 'idle' as AppStatus,
  progress: 0,
  source: null,
  transactions: [] as Transaction[],
  error: null,
  pendingCsv: null,
  hideAmounts: false,
  skippedRows: 0,
};

export const useAppStore = create<AppState>((set) => ({
  ...initial,
  user: null,
  entered: false,

  signIn: (user) => set({ user, entered: true }),
  continueWithoutAccount: () => set({ user: null, entered: true }),
  // Signing out also drops the statement: leaving someone else's numbers on
  // screen after a sign-out would be the wrong default.
  signOut: () => set({ ...initial, user: null, entered: false }),

  startParsing: (source) =>
    set({ status: 'parsing', progress: 0.05, source, error: null, pendingCsv: null }),

  setProgress: (progress) => set({ progress }),

  setTransactions: (transactions, source, skippedRows = 0) =>
    set({
      transactions,
      source,
      skippedRows,
      status: 'ready',
      progress: 1,
      error: null,
      pendingCsv: null,
    }),

  needsMapping: (load, source) =>
    set({ status: 'mapping', pendingCsv: load, source, progress: 1, error: null }),

  setError: (message) =>
    set({ status: 'error', error: message, progress: 0, pendingCsv: null }),

  toggleHideAmounts: () => set((s) => ({ hideAmounts: !s.hideAmounts })),

  reset: () => set({ ...initial }),
}));
