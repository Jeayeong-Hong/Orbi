import { GripVertical } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';

type Props = {
  title: string;
  busy: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  move: (position: 'before' | 'after', grip: HTMLButtonElement | null) => Promise<void>;
  startDrag: (event: DragEvent<HTMLButtonElement>) => void;
  endDrag: () => void;
};

export function TaskOrder({ title, busy, canMoveUp, canMoveDown, move, startDrag, endDrag }: Props) {
  const [open, setOpen] = useState(false);
  const grip = useRef<HTMLButtonElement>(null);

  function step(position: 'before' | 'after') {
    const allowed = position === 'before' ? canMoveUp : canMoveDown;
    if (busy || !allowed) return;
    grip.current?.focus({ preventScroll: true });
    setOpen(false);
    void move(position, grip.current);
  }

  return (
    <div className="orbi-order" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={(event) => {
      if (event.key !== 'Escape' || !open) return;
      setOpen(false);
      grip.current?.focus();
    }}>
      <button ref={grip} type="button" className="orbi-icon orbi-order-grip" draggable={!busy}
        aria-label={`${title} 순서 변경`} aria-expanded={open}
        aria-describedby="orbi-task-order-help" aria-disabled={busy}
        title="드래그하거나 방향키로 순서 변경"
        onClick={() => { if (!busy) setOpen(!open); }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          step(event.key === 'ArrowUp' ? 'before' : 'after');
        }}
        onDragStart={(event) => {
          if (busy) { event.preventDefault(); return; }
          setOpen(false);
          startDrag(event);
        }}
        onDragEnd={endDrag}>
        <GripVertical size={15} aria-hidden="true" />
      </button>
      {open && (
        <div className="orbi-order-actions" role="group" aria-label="이동 방향">
          <button type="button" className="orbi-subtle-button" disabled={busy || !canMoveUp} onClick={() => step('before')}>위로</button>
          <button type="button" className="orbi-subtle-button" disabled={busy || !canMoveDown} onClick={() => step('after')}>아래로</button>
        </div>
      )}
    </div>
  );
}
