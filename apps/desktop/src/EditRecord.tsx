import { Pencil } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Task } from './model';

type TaskFields = { title: string; date: string; dueOn?: string };
type Props = { saving: boolean; onEditingChange?: (editing: boolean) => void } & ({
  kind: '할 일';
  task: Task;
  submit: (fields: TaskFields) => Promise<boolean | 'invalid-date'>;
} | {
  kind: '메모';
  text: string;
  submit: (text: string) => Promise<boolean>;
});

export function EditRecord(props: Props) {
  const [editing, setEditing] = useState(false);
  const text = props.kind === '할 일' ? props.task.title : props.text;
  function toggle(next: boolean) {
    setEditing(next);
    props.onEditingChange?.(next);
  }
  return (
    <>
      <button type="button" className="orbi-icon" title={`${props.kind} 수정`}
        aria-label={`${text} 수정`} aria-haspopup="dialog"
        aria-disabled={props.saving} onClick={() => !props.saving && toggle(true)}>
        <Pencil size={15} aria-hidden="true" />
      </button>
      {editing && <Editor {...props} text={text} close={() => toggle(false)} />}
    </>
  );
}

function Editor(props: Props & { text: string; close: () => void }) {
  const { kind, text, saving, close } = props;
  const task = props.kind === '할 일' ? props.task : null;
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(text);
  const [date, setDate] = useState(task?.date ?? '');
  const [due, setDue] = useState(task?.dueOn ?? '');
  const [error, setError] = useState('');
  const title = `${kind} 수정`;
  const changed = value.trim() !== text || (task !== null && (date !== task.date || due !== (task.dueOn ?? '')));
  const canSubmit = changed && Boolean(value.trim()) && (task === null || Boolean(date));

  useEffect(() => {
    dialog.current?.showModal();
    dialog.current?.querySelector('input')?.select();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !canSubmit) return;
    const saved = props.kind === '할 일'
      ? await props.submit({ title: value.trim(), date, dueOn: due || undefined })
      : await props.submit(value.trim());
    if (saved === true) dialog.current?.close();
    else setError(saved === 'invalid-date'
      ? '같은 할 일의 원본이나 이월 항목이 선택한 날짜에 있어요. 다른 날짜를 선택해 주세요.'
      : '수정 내용을 저장하지 못했어요. 다시 시도해 주세요.');
  }

  return (
    <dialog ref={dialog} className="orbi-editor" aria-label={title} onClose={close}
      onCancel={(event) => { if (saving) event.preventDefault(); }}>
      <form onSubmit={save}>
        <h2>{title}</h2>
        <div className="orbi-inline-form">
          <input aria-label={`${kind} 내용`} value={value} required readOnly={saving}
            maxLength={kind === '할 일' ? 240 : 2000} onChange={(event) => setValue(event.target.value)} />
        </div>
        {task && (
          <div className="orbi-editor-dates">
            <label>
              계획일
              <input type="date" required min={task.date < '0001-01-01' ? task.date : '0001-01-01'}
                max={task.date > '9998-12-31' ? task.date : '9998-12-31'} value={date}
                disabled={task.completed} readOnly={saving} onChange={(event) => {
                  setError('');
                  setDate(event.target.value);
                }} />
            </label>
            <label>
              마감일
              <input type="date" min="0001-01-01" max="9998-12-31" value={due}
                readOnly={saving} onChange={(event) => setDue(event.target.value)} />
            </label>
            {task.completed && <p>완료한 할 일의 계획일은 유지됩니다.</p>}
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="orbi-editor-actions">
          <button className="orbi-subtle-button" type="button" disabled={saving} onClick={() => dialog.current?.close()}>취소</button>
          <button className="orbi-button" type="submit" disabled={saving || !canSubmit}>수정 저장</button>
        </div>
      </form>
    </dialog>
  );
}
