import { Tag } from "antd";

const jobColors: Record<string, string> = {
  queued: "default",
  running: "processing",
  succeeded: "success",
  failed: "error"
};

const failureColors: Record<string, string> = {
  dependency_conflict: "volcano",
  python_version_mismatch: "gold",
  no_matching_distribution: "orange",
  build_failure: "magenta",
  network_error: "cyan",
  missing_referenced_file: "purple",
  invalid_local_reference: "geekblue",
  no_failure: "green",
  unknown: "default",
  timeout: "red"
};

export function JobStatusTag({ status }: { status: string }) {
  return <Tag color={jobColors[status] ?? "default"}>{status}</Tag>;
}

export function FailureTag({ value }: { value?: string | null }) {
  if (!value) return <Tag>-</Tag>;
  return <Tag color={failureColors[value] ?? "default"}>{value}</Tag>;
}

export function PriorityTag({ value }: { value?: string | null }) {
  if (!value) return <Tag>-</Tag>;
  const color = value === "P0" ? "red" : value === "P1" ? "orange" : "blue";
  return <Tag color={color}>{value}</Tag>;
}

export function ReturnCodeTag({ value }: { value?: number | null }) {
  if (value === null || value === undefined) return <Tag>-</Tag>;
  if (value === 0) return <Tag color="green">0</Tag>;
  if (value === 124) return <Tag color="red">124 timeout</Tag>;
  return <Tag color="volcano">{value}</Tag>;
}

export function BoolTag({
  value,
  trueText = "是",
  falseText = "否"
}: {
  value?: boolean | null;
  trueText?: string;
  falseText?: string;
}) {
  if (value === null || value === undefined) return <Tag>-</Tag>;
  return value ? <Tag color="green">{trueText}</Tag> : <Tag>{falseText}</Tag>;
}
