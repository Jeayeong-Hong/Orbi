import type { PlannerData, Task, Note, Routine } from './model';

export type Undo =
  | { kind: 'task'; item: Task; index: number }
  | { kind: 'note'; item: Note; index: number }
  | { kind: 'routine'; item: Routine };

export type SaveOptions = { draftKey?: string; undo?: Undo };

export type PlannerViewProps = {
  data: PlannerData;
  today: string;
  saving: boolean;
  save: (next: PlannerData, options?: SaveOptions) => Promise<boolean>;
};

export const weekdays = ['월', '화', '수', '목', '금', '토', '일'];

const shortDate = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric' });
const longDate = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'full' });

export function formatDate(date: string, full = false) {
  return (full ? longDate : shortDate).format(new Date(`${date}T12:00:00`));
}
