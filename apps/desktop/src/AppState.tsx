import { useEffect, useRef, useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import App from "./App";
import { DraftProvider, type Drafts } from "./Drafts";
import type { PlannerData } from "./model";
import { UpdateControl } from "./UpdateControl";
import type { UpdateApi } from "./update-api";

declare global {
  interface Window {
    orbi: {
      load: () => Promise<PlannerData>;
      drafts: () => Promise<{ entries: Drafts; damaged: boolean }>;
      writeDraft: (key: string, value: Drafts[string] | null) => Promise<void>;
      save: (data: PlannerData, draftKey?: string) => Promise<{ backedUp: boolean }>;
      backup: () => Promise<boolean>;
      restore: () => Promise<PlannerData | null>;
      update: UpdateApi;
    };
  }
}

export function AppState() {
  const [data, setData] = useState<PlannerData | null>(null);
  const [initialDrafts, setInitialDrafts] = useState<Drafts>({});
  const [status, setStatus] = useState("기록을 불러오는 중…");
  const [busy, setBusy] = useState(false);
  const [restoreVersion, setRestoreVersion] = useState(0);
  const saving = useRef(false);

  useEffect(() => {
    let active = true;
    const loadDrafts = window.orbi.drafts().catch(() => ({ entries: {}, damaged: true }));
    Promise.all([window.orbi.load(), loadDrafts]).then(([saved, drafts]) => {
      if (!active) return;
      setInitialDrafts(drafts.entries);
      setData(saved);
      setStatus(drafts.damaged ? "일부 초안을 읽지 못했습니다." : "이 기기에 저장");
    }).catch(() => {
      if (active) setStatus("기록을 열 수 없습니다. 백업 파일을 복원할 수 있습니다.");
    });
    return () => { active = false; };
  }, []);

  async function operation<T>(action: () => Promise<T>, update: (result: T) => void, error: string) {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    try {
      update(await action());
      return true;
    } catch {
      setStatus(error);
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  function commit(next: PlannerData, draftKey?: string) {
    return operation(() => window.orbi.save(next, draftKey), ({ backedUp }) => {
      setData(next);
      setStatus(backedUp ? "이 기기에 저장됨" : "기록 저장됨 · 자동 백업 실패");
    }, "저장하지 못했습니다. 다시 시도해 주세요.");
  }

  const storageMessage = busy ? "처리 중…" : status;

  const storage = (
    <div className="orbi-storage" role="group" aria-label="로컬 저장 및 백업">
      <span role="status"><span className="orbi-motion-region" key={storageMessage}>{storageMessage}</span></span>
      {data && (
        <button type="button" disabled={busy} onClick={() => operation(window.orbi.backup, (saved) => {
          if (saved) setStatus("백업을 저장했습니다.");
        }, "백업을 저장하지 못했습니다.")}>
          <Download size={14} aria-hidden="true" />백업 내보내기
        </button>
      )}
      <button type="button" disabled={busy} onClick={() => operation(window.orbi.restore, (restored) => {
        if (!restored) return;
        setInitialDrafts({});
        setData(restored);
        setRestoreVersion((version) => version + 1);
        setStatus("백업을 복원했습니다.");
      }, "백업을 복원하지 못했습니다. Orbi 백업 파일을 확인해 주세요.")}>
        <RotateCcw size={14} aria-hidden="true" />백업 복원
      </button>
    </div>
  );

  const headerActions = (
    <div className="orbi-header-actions">
      {storage}
      <UpdateControl storageBusy={busy} />
    </div>
  );

  return data ? (
    <DraftProvider key={restoreVersion} initial={initialDrafts}>
      <App data={data} commit={commit} storage={headerActions} />
    </DraftProvider>
  ) : (
    <>
      <div className="orbi-startup orbi-motion-region">Orbi</div>
      <footer className="orbi-startup-actions">{headerActions}</footer>
    </>
  );
}
