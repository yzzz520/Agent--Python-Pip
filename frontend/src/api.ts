import type {
  CaseDetail,
  CaseListItem,
  Health,
  Job,
  Label,
  LabelInput,
  Source,
  SourceList,
  Stats
} from "./types";

const BASE = import.meta.env.VITE_API_BASE ?? "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, init);
  if (!response.ok) {
    let detail = response.statusText;
    try {
      const payload = await response.json();
      detail = payload.detail ?? JSON.stringify(payload);
    } catch {
      // keep the status text
    }
    throw new Error(`${response.status} ${detail}`);
  }
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return (await response.json()) as T;
  }
  return (await response.text()) as T;
}

function jsonInit(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  };
}

export const api = {
  health: () => request<Health>("/healthz"),
  stats: () => request<Stats>("/api/stats"),
  cases: (params: Record<string, string | number | boolean | undefined> = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== "") query.set(key, String(value));
    });
    return request<CaseListItem[]>(`/api/cases?${query.toString()}`);
  },
  caseDetail: (id: string) => request<CaseDetail>(`/api/cases/${id}`),
  caseLog: (id: string, maxChars = 20000) =>
    request<string>(`/api/cases/${id}/log?max_chars=${maxChars}`),
  casePatch: (id: string) => request<string>(`/api/cases/${id}/patch`),
  caseTrace: (id: string) => request<Record<string, unknown>>(`/api/cases/${id}/trace`),
  jobs: (limit = 50) => request<Job[]>(`/api/jobs?limit=${limit}`),
  job: (id: number) => request<Job>(`/api/jobs/${id}`),
  createJob: (caseId: string, kind: string, timeout = 300) =>
    request<Job>(`/api/cases/${caseId}/jobs`, jsonInit("POST", { kind, timeout })),
  labels: () => request<Label[]>("/api/labels"),
  label: (caseId: string) => request<Label>(`/api/labels/${caseId}`),
  saveLabel: (caseId: string, payload: LabelInput) =>
    request<Label>(`/api/labels/${caseId}`, jsonInit("PUT", payload)),
  sources: () => request<SourceList>("/api/sources"),
  addSource: (payload: {
    url: string;
    priority?: string;
    category?: string;
    kind?: string;
    risk?: string;
    tags?: string[];
  }) => request<Source>("/api/sources", jsonInit("POST", payload)),
  downloadSource: (repo: string, path: string) =>
    request<Record<string, unknown>>(
      "/api/sources/download",
      jsonInit("POST", { repo, path })
    )
};

export async function pollJob(jobId: number, timeoutMs = 10 * 60 * 1000): Promise<Job> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const job = await api.job(jobId);
    if (job.status === "succeeded" || job.status === "failed") return job;
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  throw new Error("任务轮询超时");
}
