import { useEffect, useRef, useState } from "react";
import { Archive, ArrowDownToLine, Download, RotateCcw } from "lucide-react";
import App from "./App";
import { DraftProvider, type Drafts } from "./Drafts";
import type { PlannerData } from "./model";
import { UpdateControl } from "./UpdateControl";
import { SettingsDialog } from "./SettingsDialog";
import type { UpdateApi, UpdateState } from "./update-api";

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
  const [notice, setNotice] = useState<{ message: string; level: "warning" | "confirmation" }>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateState["status"]>();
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
      setStatus("이 기기에 저장");
      if (drafts.damaged) setNotice({ level: "warning", message: "일부 초안을 읽지 못했습니다." });
    }).catch(() => {
      if (!active) return;
      setLoadFailed(true);
      setStatus("기록을 열 수 없습니다. 백업 파일을 복원할 수 있습니다.");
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
      setNotice(backedUp ? undefined : { level: "warning", message: "기록 저장됨 · 자동 백업 실패" });
    }, "저장하지 못했습니다. 다시 시도해 주세요.");
  }

  const storageMessage = busy ? "처리 중…" : status;

  const sections = (
    <>
      <section className="orbi-settings-section">
        <h3><Archive size={16} aria-hidden="true" />기록 및 백업</h3>
        <div className="orbi-storage" role="group" aria-label="로컬 저장 및 백업">
          <p role="status">{storageMessage}</p>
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
            setLoadFailed(false);
            setRestoreVersion((version) => version + 1);
            setStatus("백업을 복원했습니다.");
            setNotice({ level: "confirmation", message: "백업을 복원했습니다." });
          }, "백업을 복원하지 못했습니다. Orbi 백업 파일을 확인해 주세요.")}>
            <RotateCcw size={14} aria-hidden="true" />백업 복원
          </button>
        </div>
      </section>
      <section className="orbi-settings-section">
        <h3><ArrowDownToLine size={16} aria-hidden="true" />앱 업데이트</h3>
        <UpdateControl storageBusy={busy} onStatus={setUpdateStatus} />
      </section>
    </>
  );

  return data ? (
    <DraftProvider key={restoreVersion} initial={initialDrafts}>
      <App data={data} commit={commit}
        storageNotice={notice && <p role={notice.level === "warning" ? "status" : undefined}
          className="orbi-storage-notice" data-level={notice.level}>{notice.message}</p>}
        settings={
          <SettingsDialog updateAvailable={updateStatus === "available" || updateStatus === "ready"}>
            {sections}
          </SettingsDialog>
        } />
    </DraftProvider>
  ) : (
    <main className="orbi-startup">
      {loadFailed ? (
        <div className="orbi-recovery">
          <h1>기록 복구</h1>
          <div className="orbi-settings-content">{sections}</div>
        </div>
      ) : <p role="status">{status}</p>}
    </main>
  );
}
