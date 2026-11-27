import { PlayCircleOutlined, ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import { Button, Card, Input, Select, Space, Table, Tag, Typography, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import {
  BoolTag,
  FailureTag,
  PriorityTag,
  ReturnCodeTag
} from "../components/StatusTag";
import type { CaseListItem } from "../types";

const failureOptions = [
  "dependency_conflict",
  "python_version_mismatch",
  "no_matching_distribution",
  "build_failure",
  "network_error",
  "missing_referenced_file",
  "invalid_local_reference",
  "no_failure",
  "unknown",
  "timeout"
];

export default function Cases() {
  const [cases, setCases] = useState<CaseListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState<string>();
  const [failureType, setFailureType] = useState<string>();
  const [reviewed, setReviewed] = useState<string>();
  const [running, setRunning] = useState<number>(0);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      setCases(await api.cases({ limit: 500 }));
    } catch (err) {
      message.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    return cases.filter((item) => {
      const haystack = `${item.id} ${item.repo ?? ""} ${item.path ?? ""}`.toLowerCase();
      if (search && !haystack.includes(search.toLowerCase())) return false;
      if (priority && item.priority !== priority) return false;
      if (reviewed === "yes" && !item.reviewed) return false;
      if (reviewed === "no" && item.reviewed) return false;
      if (
        failureType &&
        !Object.values(item.failure_types).includes(failureType) &&
        item.label !== failureType
      ) {
        return false;
      }
      return true;
    });
  }, [cases, search, priority, reviewed, failureType]);

  const run = async (caseId: string, kind: "rule" | "pip") => {
    setRunning((value) => value + 1);
    try {
      const job = await api.createJob(caseId, kind, 300);
      message.success(`已提交 ${kind} 任务 #${job.id}，请到任务中心查看`);
    } catch (err) {
      message.error((err as Error).message);
    } finally {
      setRunning((value) => Math.max(0, value - 1));
    }
  };

  const columns: ColumnsType<CaseListItem> = [
    {
      title: "案例",
      dataIndex: "id",
      width: 80,
      fixed: "left",
      render: (value: string) => (
        <Button type="link" onClick={() => navigate(`/cases/${value}`)}>
          {value}
        </Button>
      )
    },
    {
      title: "仓库 / 路径",
      width: 260,
      render: (_, row) => (
        <div>
          <div>{row.repo ?? "本地手写案例"}</div>
          <Typography.Text type="secondary" className="mono">
            {row.path ?? "-"}
          </Typography.Text>
        </div>
      )
    },
    {
      title: "优先级",
      dataIndex: "priority",
      width: 90,
      render: (value: string | null) => <PriorityTag value={value} />
    },
    {
      title: "returncode",
      dataIndex: "returncode",
      width: 110,
      render: (value: number | null) => <ReturnCodeTag value={value} />
    },
    {
      title: "三方结论",
      width: 330,
      render: (_, row) => (
        <Space direction="vertical" size={2}>
          {["rule", "llm", "agent"].map((approach) => (
            <Space key={approach} size={4}>
              <Typography.Text type="secondary" style={{ width: 40 }}>
                {approach}
              </Typography.Text>
              <FailureTag value={row.failure_types[approach]} />
            </Space>
          ))}
        </Space>
      )
    },
    {
      title: "人工标签",
      dataIndex: "label",
      width: 170,
      render: (value: string | null) => <FailureTag value={value} />
    },
    {
      title: "复核",
      dataIndex: "reviewed",
      width: 80,
      render: (value: boolean) => <BoolTag value={value} trueText="已复核" falseText="待复核" />
    },
    {
      title: "恢复",
      dataIndex: "recovered",
      width: 90,
      render: (value: boolean | null) => <BoolTag value={value} trueText="已恢复" falseText="未恢复" />
    },
    {
      title: "操作",
      width: 220,
      fixed: "right",
      render: (_, row) => (
        <Space size={4}>
          <Button size="small" onClick={() => navigate(`/cases/${row.id}`)}>
            详情
          </Button>
          <Button
            size="small"
            icon={<PlayCircleOutlined />}
            loading={running > 0}
            onClick={() => void run(row.id, "rule")}
          >
            规则
          </Button>
          <Button
            size="small"
            icon={<PlayCircleOutlined />}
            loading={running > 0}
            onClick={() => void run(row.id, "pip")}
          >
            pip
          </Button>
        </Space>
      )
    }
  ];

  return (
    <div className="page-stack">
      <div className="page-actions">
        <div>
          <Typography.Title level={5} style={{ margin: 0 }}>
            案例库
          </Typography.Title>
          <Typography.Text type="secondary">
            共 {cases.length} 条案例，支持按仓库、优先级、结论和复核状态筛选
          </Typography.Text>
        </div>
        <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load()}>
          刷新
        </Button>
      </div>

      <Card>
        <Space wrap style={{ marginBottom: 16 }}>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="搜索案例 ID / 仓库 / 路径"
            style={{ width: 260 }}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            allowClear
            placeholder="优先级"
            style={{ width: 120 }}
            value={priority}
            onChange={setPriority}
            options={["P0", "P1", "P2"].map((value) => ({ value, label: value }))}
          />
          <Select
            allowClear
            showSearch
            placeholder="失败类型"
            style={{ width: 220 }}
            value={failureType}
            onChange={setFailureType}
            options={failureOptions.map((value) => ({ value, label: value }))}
          />
          <Select
            allowClear
            placeholder="复核状态"
            style={{ width: 140 }}
            value={reviewed}
            onChange={setReviewed}
            options={[
              { value: "yes", label: "已复核" },
              { value: "no", label: "待复核" }
            ]}
          />
          <Tag color="blue">筛选结果 {filtered.length}</Tag>
        </Space>
        <Table
          rowKey="id"
          className="compact-table"
          loading={loading}
          columns={columns}
          dataSource={filtered}
          scroll={{ x: 1450 }}
          pagination={{ pageSize: 12, showSizeChanger: false }}
        />
      </Card>
    </div>
  );
}
