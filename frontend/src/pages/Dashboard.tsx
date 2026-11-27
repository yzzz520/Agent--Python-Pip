import {
  AuditOutlined,
  CloudServerOutlined,
  FileSearchOutlined,
  ReloadOutlined
} from "@ant-design/icons";
import {
  Alert,
  Button,
  Card,
  Col,
  Progress,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { JobStatusTag } from "../components/StatusTag";
import type { ApproachStats, Health, Job, Stats } from "../types";

export default function Dashboard() {
  const [health, setHealth] = useState<Health>();
  const [stats, setStats] = useState<Stats>();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [healthData, statsData, jobsData] = await Promise.all([
        api.health(),
        api.stats(),
        api.jobs(6)
      ]);
      setHealth(healthData);
      setStats(statsData);
      setJobs(jobsData);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const approachColumns: ColumnsType<ApproachStats> = [
    {
      title: "方案",
      dataIndex: "label",
      render: (value: string, row) => (
        <Space>
          <Tag color={row.approach === "agent" ? "blue" : row.approach === "llm" ? "purple" : "default"}>
            {row.approach}
          </Tag>
          <span>{value}</span>
        </Space>
      )
    },
    { title: "已评测", dataIndex: "evaluated", width: 90 },
    {
      title: "严格准确率",
      dataIndex: "strict_accuracy",
      width: 210,
      render: (value: number | null) => (
        <Progress percent={Math.round((value ?? 0) * 100)} size="small" />
      )
    },
    {
      title: "平均置信度",
      dataIndex: "average_confidence",
      width: 120,
      render: (value: number | null) => (value === null ? "-" : value.toFixed(3))
    },
    { title: "tokens", dataIndex: "total_tokens", width: 110 },
    { title: "工具调用", dataIndex: "total_tool_calls", width: 100 },
    { title: "验证修复", dataIndex: "fix_verified", width: 100 }
  ];

  const jobColumns: ColumnsType<Job> = [
    { title: "任务", dataIndex: "id", width: 70 },
    { title: "案例", dataIndex: "case_id", width: 80 },
    { title: "类型", dataIndex: "kind", width: 90 },
    {
      title: "状态",
      dataIndex: "status",
      width: 110,
      render: (value: string) => <JobStatusTag status={value} />
    },
    {
      title: "结果/错误",
      ellipsis: true,
      render: (_, row) => row.error ?? JSON.stringify(row.result ?? {})
    }
  ];

  return (
    <div className="page-stack">
      <div className="page-actions">
        <div>
          <Typography.Title level={5} style={{ margin: 0 }}>
            评测总览
          </Typography.Title>
          <Typography.Text type="secondary">
            真实案例、三方归因、人工标签与修复验证
          </Typography.Text>
        </div>
        <Space wrap>
          <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load()}>
            刷新
          </Button>
          <Button type="primary" icon={<AuditOutlined />} onClick={() => navigate("/review")}>
            开始复核
          </Button>
        </Space>
      </div>

      {error && <Alert type="error" showIcon message="数据加载失败" description={error} />}

      <div className="stat-grid">
        <Card className="stat-card">
          <Statistic title="案例数" value={health?.cases ?? "-"} />
        </Card>
        <Card className="stat-card">
          <Statistic title="归因报告" value={health?.reports ?? "-"} />
        </Card>
        <Card className="stat-card">
          <Statistic title="人工标签" value={stats?.labeled_count ?? "-"} />
        </Card>
        <Card className="stat-card">
          <Statistic title="已复核" value={stats?.reviewed_count ?? "-"} />
        </Card>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} xl={16}>
          <Card title="规则 / 单步 LLM / Agent 对比" extra={<Tag color="blue">严格准确率</Tag>}>
            <Table
              rowKey="approach"
              className="compact-table"
              columns={approachColumns}
              dataSource={stats?.by_approach ?? []}
              pagination={false}
              scroll={{ x: 820 }}
            />
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title="规则侧失败类型分布" style={{ height: "100%" }}>
            <Space wrap>
              {Object.entries(stats?.dataset_failure_type_counts ?? {}).map(([key, value]) => (
                <Tag key={key} color="geekblue">
                  {key}: {value}
                </Tag>
              ))}
            </Space>
            <div style={{ marginTop: 20 }}>
              <Space direction="vertical" size={4}>
                <Typography.Text type="secondary">
                  数据集：41 条案例 · 61 份报告 · 10 条人工标签
                </Typography.Text>
                <Typography.Text type="secondary">
                  真实安装验证：case 000 recovered=true
                </Typography.Text>
              </Space>
            </div>
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} xl={16}>
          <Card title="最近任务" extra={<Button onClick={() => navigate("/jobs")}>查看全部</Button>}>
            <Table
              rowKey="id"
              className="compact-table"
              columns={jobColumns}
              dataSource={jobs}
              pagination={false}
            />
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title="快捷入口">
            <Space direction="vertical" style={{ width: "100%" }}>
              <Button block icon={<FileSearchOutlined />} onClick={() => navigate("/cases")}>
                浏览案例库
              </Button>
              <Button block icon={<CloudServerOutlined />} onClick={() => navigate("/sources")}>
                添加 GitHub 来源
              </Button>
              <Button block icon={<AuditOutlined />} onClick={() => navigate("/review")}>
                进入复核工作台
              </Button>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
