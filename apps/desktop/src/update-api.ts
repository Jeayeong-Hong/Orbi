export type UpdateState = {
  version: string;
  status: "unsupported" | "idle" | "checking" | "current" | "available" | "downloading" | "ready" | "installing" | "error";
  nextVersion?: string;
  percent?: number;
  error?: "check" | "download" | "install" | "install-interrupted" | "storage-busy";
};

export type UpdateApi = {
  getState(): Promise<UpdateState>;
  check(): Promise<UpdateState>;
  download(): Promise<UpdateState>;
  install(): Promise<UpdateState>;
  subscribe(listener: (state: UpdateState) => void): () => void;
};
