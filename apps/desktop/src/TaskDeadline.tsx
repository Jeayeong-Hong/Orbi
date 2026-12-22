import type { Task } from './model';
import { formatDate } from './planner-ui';

export function TaskDeadline({ task, today }: { task: Task; today: string }) {
  if (!task.dueOn) return null;
  const overdue = !task.completed && task.dueOn < today;
  const differentYear = task.dueOn.slice(0, 4) !== today.slice(0, 4);
  return (
    <span className="orbi-task-deadline" data-overdue={overdue}>
      마감 <time dateTime={task.dueOn} title={formatDate(task.dueOn, true)}>{formatDate(task.dueOn, differentYear)}</time>
      {overdue && <strong>마감 지남</strong>}
    </span>
  );
}
