import { CloudDownloadOutlined, PlusOutlined, ReloadOutlined, SearchOutlined } from "@ant-design/icons";
import {
  Button,
  Card,
  Form,
  Input,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { PriorityTag } from "../components/StatusTag";
import type { Source } from "../types";

interface AddSourceValues {
  url: string;
  priority?: string;
  category?: string;
  kind?: string;
  risk?: string;
  tags?: string[];
}

export default function Sources() {
  const [sources, setSources] = useState<Source[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string>();
  const [form] = Form.useForm<AddSourceValues>();

  const load = async () => {
    setLoading(true);
    try {
      const payload = await api.sources();
      setSources(payload.entries);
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
    const keyword = search.trim().toLowerCase();
    if (!keyword) return sources;
    return sources.filter((item) =>
      `${item.repo} ${item.path} ${item.category ?? ""}`.toLowerCase().includes(keyword)
    );
  }, [sources, search]);

  const add = async (values: AddSourceValues) => {
    setAdding(true);
    try {
      const source = await api.addSource(values);
      message.success(`已添加 ${source.repo} :: ${source.path}`);
      form.resetFields();
      await load();
    } catch (err) {
      message.error((err as Error).message);
    } finally {
      setAdding(false);
    }
  };

  const download = async (source: Source) => {
    setDownloadingId(source.id);
    try {
      const result = await api.downloadSource(source.repo, source.path);
      message.success(
        `下载完成：case ${String(result.case_id ?? "-")} · ${source.repo}`
      );
    } catch (err) {
      message.error((err as Error).message);
    } finally {
      setDownloadingId(undefined);
    }
  };

  const columns: ColumnsType<Source> = [
    {
      title: "仓库 / 路径",
      width: 360,
      render: (_, row) => (
        <div>
          <div>{row.repo}</div>
          <Typography.Text type="secondary" className="mono">
            {row.path}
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
    { title: "分类", dataIndex: "category", width: 130 },
    { title: "类型", dataIndex: "kind", width: 90 },
    {
      title: "来源",
      dataIndex: "curated",
      width: 100,
      render: (value: boolean) => (
        <Tag color={value ? "green" : "orange"}>{value ? "人工" : "自动"}</Tag>
      )
    },
    { title: "stars", dataIndex: "stars", width: 90 },
    {
      title: "操作",
      width: 160,
      render: (_, row) => (
        <Button
          icon={<CloudDownloadOutlined />}
          loading={downloadingId === row.id}
          onClick={() => void download(row)}
        >
          下载
        </Button>
      )
    }
  ];

  return (
    <div className="page-stack">
      <div className="page-actions">
        <div>
          <Typography.Title level={5} style={{ margin: 0 }}>
            数据来源
          </Typography.Title>
          <Typography.Text type="secondary">
            从 GitHub 添加真实 requirements，按 commit SHA 下载并写入 manifest
          </Typography.Text>
        </div>
        <Button icon={<ReloadOutlined />} loading={loading} onClick={() => void load()}>
          刷新
        </Button>
      </div>

      <Card title="添加 GitHub 来源">
        <Form
          form={form}
          layout="inline"
          initialValues={{ priority: "P1" }}
          onFinish={(values) => void add(values)}
          style={{ rowGap: 12 }}
        >
          <Form.Item
            name="url"
            rules={[{ required: true, message: "请输入 GitHub URL 或 owner/repo" }]}
            style={{ minWidth: 380 }}
          >
            <Input placeholder="https://github.com/owner/repo/blob/main/requirements.txt" />
          </Form.Item>
          <Form.Item name="priority">
            <Select
              style={{ width: 100 }}
              options={["P0", "P1", "P2"].map((value) => ({ value, label: value }))}
            />
          </Form.Item>
          <Form.Item name="category">
            <Input placeholder="分类，可选" style={{ width: 140 }} />
          </Form.Item>
          <Form.Item name="kind">
            <Select
              allowClear
              placeholder="类型"
              style={{ width: 120 }}
              options={["运行时", "开发", "示例", "子模块"].map((value) => ({ value, label: value }))}
            />
          </Form.Item>
          <Form.Item name="tags">
            <Select mode="tags" placeholder="标签" style={{ minWidth: 140 }} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={adding}>
              添加
            </Button>
          </Form.Item>
        </Form>
      </Card>

      <Card>
        <Space wrap style={{ marginBottom: 16 }}>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="搜索仓库 / 路径 / 分类"
            style={{ width: 320 }}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Tag color="blue">共 {filtered.length} 条</Tag>
        </Space>
        <Table
          rowKey="id"
          className="compact-table"
          loading={loading}
          columns={columns}
          dataSource={filtered}
          pagination={{ pageSize: 12, showSizeChanger: false }}
          scroll={{ x: 980 }}
        />
      </Card>
    </div>
  );
}
