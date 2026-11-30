import type { PlannerData } from './model';

export type PlannerViewProps = {
  data: PlannerData;
  today: string;
  saving: boolean;
  save: (next: PlannerData) => Promise<boolean>;
};

export const weekdays = ['월', '화', '수', '목', '금', '토', '일'];

const shortDate = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric' });
const longDate = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'full' });

export function formatDate(date: string, full = false) {
  return (full ? longDate : shortDate).format(new Date(`${date}T12:00:00`));
}
