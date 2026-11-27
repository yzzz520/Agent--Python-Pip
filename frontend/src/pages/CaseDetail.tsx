import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  ExperimentOutlined,
  PlayCircleOutlined,
  ReloadOutlined
} from "@ant-design/icons";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Modal,
  Space,
  Spin,
  Tabs,
  Tag,
  Typography,
  message
} from "antd";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, pollJob } from "../api";
import {
  BoolTag,
  FailureTag,
  PriorityTag,
  ReturnCodeTag
} from "../components/StatusTag";
import type { CaseDetail as CaseDetailType } from "../types";

const jobOptions = [
  { kind: "rule", label: "跑规则", timeout: 300 },
  { kind: "pip", label: "跑 pip", timeout: 300 },
  { kind: "llm", label: "跑 LLM", timeout: 300 },
  { kind: "agent", label: "跑 Agent", timeout: 600 },
  { kind: "verify", label: "验证修复", timeout: 600 }
];

export default function CaseDetail() {
  const { caseId } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<CaseDetailType>();
  const [log, setLog] = useState("");
  const [patch, setPatch] = useState("");
  const [trace, setTrace] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningKind, setRunningKind] = useState<string>();

  const load = async () => {
    if (!caseId) return;
    setLoading(true);
    try {
      const detailResult = await api.caseDetail(caseId);
      setDetail(detailResult);
      const [logResult, patchResult, traceResult] = await Promise.allSettled([
        api.caseLog(caseId, 20000),
        api.casePatch(caseId),
        api.caseTrace(caseId)
      ]);
      setLog(logResult.status === "fulfilled" ? logResult.value : "");
      setPatch(patchResult.status === "fulfilled" ? patchResult.value : "");
      setTrace(traceResult.status === "fulfilled" ? traceResult.value : null);
    } catch (err) {
      message.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [caseId]);

  const runJob = async (kind: string, timeout: number) => {
    if (!caseId) return;
    if (kind === "verify" && !window.confirm("真实安装验证可能需要几分钟，确认执行？")) return;
    setRunningKind(kind);
    try {
      const job = await api.createJob(caseId, kind, timeout);
      message.loading({ content: `任务 #${job.id} 已提交，等待执行...`, key: "job", duration: 0 });
      const final = await pollJob(job.id, timeout * 1000);
      if (final.status === "succeeded") {
        message.success({ content: `任务 #${job.id} 执行成功`, key: "job" });
      } else {
        message.error({ content: `任务失败：${final.error ?? "unknown"}`, key: "job" });
      }
      await load();
    } catch (err) {
      message.error({ content: (err as Error).message, key: "job" });
    } finally {
      setRunningKind(undefined);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: 80, textAlign: "center" }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!detail) {
    return <Alert type="error" message="案例不存在或加载失败" />;
  }

  const reports = detail.reports ?? [];
  const label = detail.label;
  const verification = detail.verification;

  const tabItems = [
    {
      key: "overview",
      label: "概览",
      children: (
        <Space direction="vertical" size={16} style={{ width: "100%" }}>
          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label="案例">{detail.id}</Descriptions.Item>
            <Descriptions.Item label="优先级">
              <PriorityTag value={detail.priority} />
            </Descriptions.Item>
            <Descriptions.Item label="仓库">{detail.repo ?? "本地手写案例"}</Descriptions.Item>
            <Descriptions.Item label="路径">{detail.path ?? "-"}</Descriptions.Item>
            <Descriptions.Item label="commit">{detail.commit_sha ?? "-"}</Descriptions.Item>
            <Descriptions.Item label="returncode">
              <ReturnCodeTag value={detail.latest_run?.returncode} />
            </Descriptions.Item>
            <Descriptions.Item label="人工标签">
              <FailureTag value={label?.failure_type} />
            </Descriptions.Item>
            <Descriptions.Item label="复核状态">
              <BoolTag value={label?.reviewed} trueText="已复核" falseText="待复核" />
            </Descriptions.Item>
          </Descriptions>

          <div className="detail-grid">
            <Card title="三方归因">
              <Space direction="vertical" size={12} style={{ width: "100%" }}>
                {reports.length === 0 && <Alert type="warning" message="还没有归因报告" />}
                {reports.map((report) => (
                  <Card
                    key={report.approach}
                    size="small"
                    className="report-card"
                    title={
                      <Space>
                        <Tag color="blue">{report.approach}</Tag>
                        <FailureTag value={report.failure_type} />
                        <Typography.Text type="secondary">
                          confidence {report.confidence}
                        </Typography.Text>
                      </Space>
                    }
                  >
                    <Typography.Paragraph>{report.root_cause}</Typography.Paragraph>
                    {report.evidence?.length > 0 && (
                      <>
                        <Typography.Text strong>证据</Typography.Text>
                        <ul className="mono">
                          {report.evidence.map((line, index) => (
                            <li key={index}>{line}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    {report.suggestions?.length > 0 && (
                      <>
                        <Typography.Text strong>建议</Typography.Text>
                        <ul>
                          {report.suggestions.map((line, index) => (
                            <li key={index}>{line}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    <Space wrap>
                      {report.fix_verified && <Tag color="green">fix_verified</Tag>}
                      {report.total_tokens ? <Tag>tokens {report.total_tokens}</Tag> : null}
                      {report.tool_calls ? <Tag>tools {report.tool_calls}</Tag> : null}
                    </Space>
                  </Card>
                ))}
              </Space>
            </Card>

            <Space direction="vertical" size={16} style={{ width: "100%" }}>
              <Card title="修复验证">
                {verification ? (
                  <dl className="kv-list">
                    <dt>recovered</dt>
                    <dd>
                      <BoolTag value={verification.recovered} trueText="已恢复" falseText="未恢复" />
                    </dd>
                    <dt>安装 returncode</dt>
                    <dd>{verification.install_returncode ?? "-"}</dd>
                    <dt>pip check</dt>
                    <dd>{verification.pip_check_returncode ?? "-"}</dd>
                    <dt>安装耗时</dt>
                    <dd>{verification.install_duration_sec ?? "-"} 秒</dd>
                    <dt>patch</dt>
                    <dd>{verification.patch_path ?? "-"}</dd>
                  </dl>
                ) : (
                  <Typography.Text type="secondary">还没有真实安装级验证。</Typography.Text>
                )}
              </Card>
              <Card title="快捷操作">
                <Space wrap>
                  <Button onClick={() => navigate("/review")} icon={<CheckCircleOutlined />}>
                    去复核
                  </Button>
                  {detail.source_url && (
                    <Button href={detail.source_url} target="_blank">
                      打开 GitHub
                    </Button>
                  )}
                </Space>
              </Card>
            </Space>
          </div>
        </Space>
      )
    },
    {
      key: "requirements",
      label: "requirements",
      children: <pre className="scroll-box light mono">{detail.requirements_text || "(空)"}</pre>
    },
    {
      key: "log",
      label: "原始日志",
      children: log ? (
        <pre className="scroll-box mono">{log}</pre>
      ) : (
        <Alert type="info" message="没有可用的原始日志" />
      )
    },
    {
      key: "patch",
      label: "修复 patch",
      children: patch ? (
        <pre className="scroll-box light mono">{patch}</pre>
      ) : (
        <Alert type="info" message="该案例还没有验证通过的 patch" />
      )
    },
    {
      key: "trace",
      label: "Agent 轨迹",
      children: trace ? (
        <pre className="scroll-box mono">{JSON.stringify(trace, null, 2)}</pre>
      ) : (
        <Alert type="info" message="该案例还没有 Agent 工具调用轨迹" />
      )
    }
  ];

  return (
    <div className="page-stack">
      <div className="page-actions">
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate("/cases")}>
            返回案例库
          </Button>
          <Typography.Title level={5} style={{ margin: 0 }}>
            案例 {detail.id}
          </Typography.Title>
          <PriorityTag value={detail.priority} />
          <BoolTag value={detail.reviewed} trueText="已复核" falseText="待复核" />
          {verification?.recovered && <Tag color="green">已恢复</Tag>}
        </Space>
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={() => void load()}>
            刷新
          </Button>
          {jobOptions.map((item) => (
            <Button
              key={item.kind}
              type={item.kind === "agent" ? "primary" : "default"}
              icon={item.kind === "verify" ? <ExperimentOutlined /> : <PlayCircleOutlined />}
              loading={runningKind === item.kind}
              disabled={Boolean(runningKind) && runningKind !== item.kind}
              onClick={() => void runJob(item.kind, item.timeout)}
            >
              {item.label}
            </Button>
          ))}
        </Space>
      </div>

      <Card>
        <Tabs items={tabItems} destroyInactiveTabPane />
      </Card>
    </div>
  );
}
