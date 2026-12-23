import { useId, useRef, type ReactNode } from "react";
import { Settings, X } from "lucide-react";

export function SettingsDialog({ updateAvailable, children }: { updateAvailable: boolean; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const updateHint = useId();

  return (
    <>
      <button type="button" className="orbi-icon orbi-settings-trigger" title="설정" aria-label="설정"
        aria-haspopup="dialog" aria-describedby={updateAvailable ? updateHint : undefined}
        onClick={() => dialog.current?.showModal()}>
        <Settings size={18} aria-hidden="true" />
        {updateAvailable && <span className="orbi-settings-dot" aria-hidden="true" />}
      </button>
      {updateAvailable && <span id={updateHint} className="orbi-sr-only">새 업데이트가 있어요.</span>}
      <dialog ref={dialog} className="orbi-settings" aria-labelledby={heading}>
        <div className="orbi-settings-header">
          <h2 id={heading}>설정</h2>
          <button type="button" className="orbi-icon" aria-label="설정 닫기" onClick={() => dialog.current?.close()}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="orbi-settings-content">{children}</div>
      </dialog>
    </>
  );
}
