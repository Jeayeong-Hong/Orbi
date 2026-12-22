import { Pencil } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';

type Props = {
  kind: '할 일' | '메모';
  text: string;
  saving: boolean;
  submit: (text: string) => Promise<boolean>;
};

export function EditRecord(props: Props) {
  const [editing, setEditing] = useState(false);
  return (
    <>
      <button type="button" className="orbi-icon" title={`${props.kind} 수정`}
        aria-label={`${props.text} 수정`} aria-haspopup="dialog"
        aria-disabled={props.saving} onClick={() => !props.saving && setEditing(true)}>
        <Pencil size={15} aria-hidden="true" />
      </button>
      {editing && <Editor {...props} close={() => setEditing(false)} />}
    </>
  );
}

function Editor({ kind, text, saving, submit, close }: Props & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(text);
  const [error, setError] = useState(false);
  const title = `${kind} 수정`;
  const unchanged = !value.trim() || value.trim() === text;

  useEffect(() => {
    dialog.current?.showModal();
    dialog.current?.querySelector('input')?.select();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || unchanged) return;
    if (await submit(value.trim())) dialog.current?.close();
    else setError(true);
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
        {error && <p role="alert">저장하지 못했어요. 다시 시도해 주세요.</p>}
        <div className="orbi-editor-actions">
          <button className="orbi-subtle-button" type="button" disabled={saving} onClick={() => dialog.current?.close()}>취소</button>
          <button className="orbi-button" type="submit" disabled={saving || unchanged}>수정 저장</button>
        </div>
      </form>
    </dialog>
  );
}
