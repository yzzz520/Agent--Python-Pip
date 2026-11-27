export const FAILURE_TYPES = [
  "dependency_conflict",
  "python_version_mismatch",
  "no_matching_distribution",
  "build_failure",
  "network_error",
  "missing_referenced_file",
  "invalid_local_reference",
  "no_failure",
  "unknown"
];

export const FAILURE_LABELS: Record<string, string> = {
  dependency_conflict: "依赖版本冲突",
  python_version_mismatch: "Python 版本不匹配",
  no_matching_distribution: "没有可用分发",
  build_failure: "构建失败",
  network_error: "网络错误",
  missing_referenced_file: "缺少被引用文件",
  invalid_local_reference: "非法本地引用",
  no_failure: "解析成功",
  unknown: "未知"
};
