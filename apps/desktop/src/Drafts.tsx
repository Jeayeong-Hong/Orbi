import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Note, PlannerData, Review } from './model';
import type { PlannerViewProps } from './planner-ui';

type Draft = {
  task: string;
  note: Pick<Note, 'text' | 'forReview'>;
  review: Omit<Review, 'week'>;
};

export type Drafts = Record<string, Draft[keyof Draft]>;
type Entry = { value: Draft[keyof Draft] | null; status: 'pending' | 'saved' | 'error' };
type Entries = Record<string, Entry>;
const Context = createContext<{
  entries: Entries;
  change: (key: string, value: Entry['value']) => void;
  clear: (key: string, entry: Entry | undefined) => void;
} | null>(null);

export function DraftProvider({ initial, children }: { initial: Drafts; children: ReactNode }) {
  const [entries, setEntries] = useState<Entries>(() => Object.fromEntries(
    Object.entries(initial).map(([key, value]) => [key, { value, status: 'saved' }]),
  ));

  function change(key: string, value: Entry['value']) {
    const entry: Entry = { value, status: 'pending' };
    setEntries((current) => ({ ...current, [key]: entry }));
    const finish = (status: Entry['status']) => setEntries((current) => {
      if (current[key] !== entry) return current;
      const result = { ...current };
      if (status === 'saved' && value === null) delete result[key];
      else result[key] = { ...entry, status };
      return result;
    });
    void window.orbi.writeDraft(key, value).then(() => finish('saved'), () => finish('error'));
  }

  function clear(key: string, submitted: Entry | undefined) {
    setEntries((current) => {
      if (current[key]?.value !== submitted?.value) return current;
      const result = { ...current };
      delete result[key];
      return result;
    });
  }

  return (
    <Context.Provider value={{ entries, change, clear }}>
      {Object.values(entries).some((entry) => entry.status === 'error') &&
        <p role="alert" className="orbi-save-error">초안을 기기에 저장하지 못했습니다. 앱을 닫기 전에 내용을 저장해 주세요.</p>}
      {children}
    </Context.Provider>
  );
}

export function useDraft<K extends keyof Draft>(kind: K, date: string, fallback: Draft[K], save: PlannerViewProps['save']) {
  const context = useContext(Context);
  if (!context) throw new Error('Missing draft provider');
  const key = `${kind}:${date}`;
  const entry = context.entries[key];
  // The SQLite boundary validates each payload against its key.
  const value = (entry?.value ?? fallback) as Draft[K];
  function change(next: Draft[K]) {
    const unchanged = typeof next === 'string' ? next === fallback : JSON.stringify(next) === JSON.stringify(fallback);
    context?.change(key, unchanged ? null : next);
  }
  async function submit(data: PlannerData) {
    const saved = await save(data, { draftKey: key });
    if (saved) context?.clear(key, entry);
    return saved;
  }
  const status = entry?.status === 'saved' ? '초안 저장됨' : entry?.status === 'pending' ? '초안 저장 중…' : '';
  return { value, change, status, submit };
}
