export interface Health {
  status: string;
  cases: number;
  reports: number;
  data_dir: string;
  db: string;
}

export interface ApproachStats {
  approach: string;
  label: string;
  evaluated: number;
  strict_correct: number;
  lenient_correct: number;
  strict_accuracy: number | null;
  lenient_accuracy: number | null;
  average_confidence: number | null;
  total_tokens: number;
  total_tool_calls: number;
  fix_verified: number;
}

export interface Stats {
  case_count: number;
  labeled_count: number;
  reviewed_count: number;
  by_approach: ApproachStats[];
  dataset_failure_type_counts: Record<string, number>;
  label_failure_type_counts: Record<string, number>;
}

export interface Report {
  approach: string;
  failure_type: string;
  root_cause: string;
  evidence: string[];
  suggestions: string[];
  confidence: number;
  model?: string | null;
  prompt_version?: string | null;
  total_tokens?: number;
  tool_calls?: number;
  latency_ms?: number | null;
  fix_verified?: boolean;
  verification_note?: string | null;
  generated_at?: string | null;
}

export interface Label {
  case_id: string;
  failure_type: string;
  root_cause_hint?: string | null;
  acceptable: string[];
  ambiguous: boolean;
  note?: string | null;
  reviewed: boolean;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
}

export interface Verification {
  case_id: string;
  recovered: boolean;
  install_returncode?: number | null;
  pip_check_returncode?: number | null;
  install_duration_sec?: number | null;
  fixed_requirements_path?: string | null;
  patch_path?: string | null;
  install_log_path?: string | null;
  venv_path?: string | null;
  generated_at?: string | null;
}

export interface Run {
  id: number;
  run_mode: string;
  returncode?: number | null;
  timed_out: boolean;
  duration_sec?: number | null;
  python?: string | null;
  pip_version?: string | null;
  log_path?: string | null;
}

export interface CaseListItem {
  id: string;
  repo?: string | null;
  path?: string | null;
  priority?: string | null;
  category?: string | null;
  returncode?: number | null;
  failure_types: Record<string, string | null>;
  label?: string | null;
  reviewed: boolean;
  fix_verified: boolean;
  recovered?: boolean | null;
}

export interface CaseDetail extends Omit<CaseListItem, "label"> {
  commit_sha?: string | null;
  source_url?: string | null;
  sha256?: string | null;
  requirements_text: string;
  error_log_tail: string;
  reports: Report[];
  label?: Label | null;
  verification?: Verification | null;
  latest_run?: Run | null;
}

export interface Job {
  id: number;
  case_id: string;
  kind: string;
  status: string;
  timeout_sec: number;
  error?: string | null;
  result?: Record<string, unknown> | null;
  created_at?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
}

export interface Source {
  id: string;
  repo: string;
  path: string;
  priority?: string | null;
  category?: string | null;
  kind?: string | null;
  risk?: string | null;
  tags: string[];
  curated: boolean;
  stars?: number | null;
  raw_url?: string | null;
  discovery_source?: string | null;
}

export interface SourceList {
  count: number;
  entries: Source[];
}

export interface LabelInput {
  failure_type: string;
  root_cause_hint?: string;
  acceptable?: string[];
  ambiguous?: boolean;
  note?: string;
  reviewed?: boolean;
  reviewed_by?: string;
}
