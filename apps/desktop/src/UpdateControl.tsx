import { useEffect, useId, useRef, useState } from "react";
import type { UpdateState } from "./update-api";

type Command = "check" | "download" | "install";
type Failure = NonNullable<UpdateState["error"]> | "getState";
type Connection = { revision: number; status?: UpdateState["status"]; command: Command | null };

const labels = {
  getState: "다시 시도",
  check: "업데이트 확인",
  download: "업데이트 다운로드",
  install: "재시작해 설치",
};

const errors: Record<Failure, string> = {
  getState: "업데이트 상태를 불러오지 못했어요.",
  check: "업데이트를 확인하지 못했어요.",
  download: "다운로드하지 못했어요.",
  install: "설치하지 못했어요.",
  "install-interrupted": "이전 업데이트가 완료되지 않았어요.",
  "storage-busy": "저장이나 백업이 끝나면 설치할 수 있어요.",
};

const progressMessages = {
  check: "확인 중…",
  download: "다운로드 중…",
  install: "설치 준비 중…",
};

const statusMessages: Partial<Record<UpdateState["status"], string>> = {
  unsupported: "설치형 앱에서 업데이트할 수 있어요.",
  current: "최신 버전",
  available: "새 버전",
  ready: "설치 준비 완료",
};

const runningCommands: Partial<Record<UpdateState["status"], Command>> = {
  checking: "check",
  downloading: "download",
  installing: "install",
};

const nextCommands: Partial<Record<UpdateState["status"], Command>> = {
  available: "download",
  ready: "install",
};

export function UpdateControl({ storageBusy, onStatus }: {
  storageBusy: boolean;
  onStatus: (status: UpdateState["status"] | undefined) => void;
}) {
  const [state, setState] = useState<UpdateState>();
  const [failure, setFailure] = useState<Failure>();
  const [pending, setPending] = useState<Command>();
  const [attempt, setAttempt] = useState(0);
  const connection = useRef<Connection | null>(null);
  const statusId = useId();

  useEffect(() => {
    const session: Connection = { revision: 0, command: null };
    connection.current = session;
    let unsubscribe: (() => void) | undefined;

    async function connect() {
      try {
        const api = window.orbi.update;
        unsubscribe = api.subscribe((next) => {
          if (connection.current !== session) return;
          session.revision += 1;
          session.status = next.status;
          setState(next);
          setFailure(undefined);
        });
        const initial = await api.getState();
        if (connection.current === session && session.revision === 0) {
          setState(initial);
        }
      } catch {
        if (connection.current === session && session.revision === 0) {
          setFailure("getState");
        }
      }
    }

    void connect();
    return () => {
      connection.current = null;
      unsubscribe?.();
    };
  }, [attempt]);

  async function run(command: Command) {
    const session = connection.current;
    if (!session || session.command || (command === "install" && storageBusy)) return;
    session.command = command;
    const revision = session.revision;
    setPending(command);
    setFailure(undefined);

    try {
      const result = await window.orbi.update[command]();
      // A newer notification may arrive before an older IPC reply.
      if (connection.current === session && session.revision === revision) {
        setState(result);
      }
    } catch {
      if (connection.current === session && (
        session.revision === revision || (session.status && runningCommands[session.status] === command)
      )) {
        setFailure(command);
      }
    } finally {
      if (connection.current === session) {
        session.command = null;
        setPending(undefined);
      }
    }
  }

  const status = state?.status;
  useEffect(() => { onStatus(status); }, [onStatus, status]);
  const error = failure ?? state?.error ?? (status === "error" ? "check" : undefined);
  const running = error || !status ? undefined : runningCommands[status];
  const retry = error === "storage-busy" ? "install" : error === "install-interrupted" ? "check" : error;
  const nextCommand = status ? nextCommands[status] ?? "check" : "getState";
  const action = pending ?? retry ?? running ?? nextCommand;
  const waitingForStorage = action === "install" && storageBusy;
  const working = running ?? pending;
  const visibleError = waitingForStorage ? "storage-busy" : working ? undefined : error;
  const locked = waitingForStorage || Boolean(working) || (!state && !error);
  const stateMessage = status ? statusMessages[status] : "업데이트 상태 확인 중…";
  const updateMessage = working ? progressMessages[working] : stateMessage;
  const message = visibleError ? errors[visibleError] : updateMessage;
  const nextVersion = !visibleError && !working && (status === "available" || status === "ready")
    ? state?.nextVersion : undefined;
  const percent = state?.percent;
  const progress = status === "downloading" && !error && typeof percent === "number" && Number.isFinite(percent)
    ? Math.round(Math.min(100, Math.max(0, percent))) : undefined;

  return (
    <div className="orbi-update" role="group" aria-label="앱 업데이트">
      {state && <span className="orbi-update-version">v{state.version}</span>}
      <span id={statusId} role="status" data-error={Boolean(visibleError) && visibleError !== "storage-busy"}>
        {message}{nextVersion && ` ${nextVersion}`}
      </span>
      {progress !== undefined && (
        <span role="progressbar" aria-label="업데이트 다운로드 진행률" aria-valuenow={progress}>{progress}%</span>
      )}
      {status !== "unsupported" && (
        <button type="button" aria-disabled={locked} aria-describedby={statusId} onClick={() => {
          if (locked) return;
          if (action === "getState") {
            setFailure(undefined);
            setAttempt((count) => count + 1);
          } else {
            void run(action);
          }
        }}>{labels[action]}</button>
      )}
    </div>
  );
}
