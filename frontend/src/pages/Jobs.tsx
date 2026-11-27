import { CopyOutlined, EyeOutlined, ReloadOutlined, RetweetOutlined } from "@ant-design/icons";
import { Button, Card, Space, Table, Tag, Typography, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { JobStatusTag } from "../components/StatusTag";
import type { Job } from "../types";

export default function Jobs() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      setJobs(await api.jobs(100));
    } catch (err) {
      message.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 2500);
    return () => window.clearInterval(timer);
  }, []);

  const retry = async (row: Job) => {
    try {
      const job = await api.createJob(row.case_id, row.kind, row.timeout_sec);
      message.success(`已重新提交任务 #${job.id}`);
      await load();
    } catch (err) {
      message.error((err as Error).message);
    }
  };

  const copyError = async (row: Job) => {
    try {
      await navigator.clipboard.writeText(row.error ?? JSON.stringify(row.result ?? {}, null, 2));
      message.success("已复制");
    } catch {
      message.error("复制失败");
    }
  };

  const columns: ColumnsType<Job> = [
    { title: "任务", dataIndex: "id", width: 80 },
    {
      title: "案例",
      dataIndex: "case_id",
      width: 90,
      render: (value: string) => (
        <Button type="link" onClick={() => navigate(`/cases/${value}`)}>
          {value}
        </Button>
      )
    },
    { title: "类型", dataIndex: "kind", width: 90, render: (value: string) => <Tag>{value}</Tag> },
    {
      title: "状态",
      dataIndex: "status",
      width: 110,
      render: (value: string) => <JobStatusTag status={value} />
    },
    { title: "超时", dataIndex: "timeout_sec", width: 80 },
    {
      title: "结果 / 错误",
      ellipsis: true,
      render: (_, row) => (
        <Typography.Text type={row.error ? "danger" : undefined}>
          {row.error ?? JSON.stringify(row.result ?? {})}
        </Typography.Text>
      )
    },
    {
      title: "操作",
      width: 220,
      render: (_, row) => (
        <Space size={4}>
          <Button size="small" icon={<EyeOutlined />} onClick={() => navigate(`/cases/${row.case_id}`)}>
            案例
          </Button>
          <Button size="small" icon={<RetweetOutlined />} onClick={() => void retry(row)}>
            重试
          </Button>
          <Button size="small" icon={<CopyOutlined />} onClick={() => void copyError(row)}>
            复制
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
            任务中心
          </Typography.Title>
          <Typography.Text type="secondary">
            异步重跑规则 / pip / LLM / Agent / 修复验证，每 2.5 秒自动刷新
          </Typography.Text>
        </div>
        <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load()}>
          刷新
        </Button>
      </div>
      <Card>
        <Table
          rowKey="id"
          className="compact-table"
          loading={loading}
          columns={columns}
          dataSource={jobs}
          pagination={{ pageSize: 12, showSizeChanger: false }}
          scroll={{ x: 900 }}
        />
      </Card>
    </div>
  );
}
