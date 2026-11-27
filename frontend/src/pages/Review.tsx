import {
  LeftOutlined,
  ReloadOutlined,
  RightOutlined,
  SaveOutlined
} from "@ant-design/icons";
import {
  Alert,
  Button,
  Card,
  Col,
  Form,
  Input,
  Row,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tag,
  Typography,
  message
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { FAILURE_LABELS, FAILURE_TYPES } from "../constants";
import { FailureTag } from "../components/StatusTag";
import type { CaseDetail, CaseListItem, LabelInput, Report } from "../types";

const failureOptions = FAILURE_TYPES.map((value) => ({
  value,
  label: `${value} · ${FAILURE_LABELS[value] ?? ""}`
}));

export default function Review() {
  const [cases, setCases] = useState<CaseListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [detail, setDetail] = useState<CaseDetail>();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<LabelInput>();

  const loadCases = async () => {
    try {
      const list = await api.cases({ limit: 500 });
      setCases(list);
      setSelectedId((current) => current ?? list.find((item) => !item.reviewed)?.id ?? list[0]?.id);
    } catch (err) {
      message.error((err as Error).message);
    }
  };

  useEffect(() => {
    void loadCases();
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    api
      .caseDetail(selectedId)
      .then((data) => {
        setDetail(data);
        form.setFieldsValue({
          failure_type: data.label?.failure_type ?? data.reports[0]?.failure_type ?? "unknown",
          root_cause_hint: data.label?.root_cause_hint ?? "",
          acceptable: data.label?.acceptable ?? [],
          ambiguous: data.label?.ambiguous ?? false,
          note: data.label?.note ?? "",
          reviewed: data.label?.reviewed ?? true,
          reviewed_by: data.label?.reviewed_by ?? "web"
        });
      })
      .catch((err) => message.error((err as Error).message))
      .finally(() => setLoading(false));
  }, [selectedId, form]);

  const currentIndex = useMemo(
    () => cases.findIndex((item) => item.id === selectedId),
    [cases, selectedId]
  );

  const go = (delta: number) => {
    const next = cases[currentIndex + delta];
    if (next) setSelectedId(next.id);
  };

  const save = async () => {
    if (!selectedId) return;
    setSaving(true);
    try {
      const values = await form.validateFields();
      const saved = await api.saveLabel(selectedId, {
        ...values,
        reviewed: values.reviewed ?? true,
        reviewed_by: values.reviewed_by || "web"
      });
      message.success(`案例 ${saved.case_id} 标签已保存并标记为已复核`);
      await loadCases();
      setDetail(await api.caseDetail(selectedId));
    } catch (err) {
      message.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const reportColumns: ColumnsType<Report> = [
    { title: "方案", dataIndex: "approach", width: 80, render: (value: string) => <Tag>{value}</Tag> },
    {
      title: "结论",
      dataIndex: "failure_type",
      width: 200,
      render: (value: string) => <FailureTag value={value} />
    },
    { title: "置信度", dataIndex: "confidence", width: 90 },
    {
      title: "根因",
      dataIndex: "root_cause",
      ellipsis: true
    }
  ];

  return (
    <div className="page-stack">
      <div className="page-actions">
        <div>
          <Typography.Title level={5} style={{ margin: 0 }}>
            人工复核工作台
          </Typography.Title>
          <Typography.Text type="secondary">
            先读日志，再对照规则 / LLM / Agent，最后写入 golden label
          </Typography.Text>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => void loadCases()}>
            刷新队列
          </Button>
          <Button icon={<LeftOutlined />} disabled={currentIndex <= 0} onClick={() => go(-1)}>
            上一条
          </Button>
          <Button
            icon={<RightOutlined />}
            disabled={currentIndex < 0 || currentIndex >= cases.length - 1}
            onClick={() => go(1)}
          >
            下一条
          </Button>
        </Space>
      </div>

      <Card>
        <Space wrap>
          <Typography.Text strong>选择案例</Typography.Text>
          <Select
            showSearch
            style={{ width: 360 }}
            value={selectedId}
            onChange={setSelectedId}
            optionFilterProp="label"
            options={cases.map((item) => ({
              value: item.id,
              label: `${item.id} · ${item.repo ?? "本地手写"} · ${item.label ?? "未标注"}`
            }))}
          />
          <Tag color="blue">
            队列 {currentIndex + 1} / {cases.length}
          </Tag>
        </Space>
      </Card>

      {loading ? (
        <div style={{ padding: 80, textAlign: "center" }}>
          <Spin size="large" />
        </div>
      ) : detail ? (
        <div className="review-grid">
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            <Card title={`requirements · ${detail.id}`}>
              <pre className="scroll-box light mono" style={{ maxHeight: 280 }}>
                {detail.requirements_text || "(空)"}
              </pre>
            </Card>
            <Card title="pip 原始日志（尾部）">
              <pre className="scroll-box mono">{detail.error_log_tail || "(无日志)"}</pre>
            </Card>
          </Space>

          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            <Card title="写入 golden label">
              <Form form={form} layout="vertical">
                <Form.Item
                  name="failure_type"
                  label="failure_type"
                  rules={[{ required: true, message: "请选择失败类型" }]}
                >
                  <Select showSearch options={failureOptions} />
                </Form.Item>
                <Form.Item name="root_cause_hint" label="root_cause_hint">
                  <Input.TextArea rows={3} placeholder="用一句话写清根因" />
                </Form.Item>
                <Form.Item name="acceptable" label="acceptable（可选，多选）">
                  <Select mode="multiple" options={failureOptions} />
                </Form.Item>
                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item name="ambiguous" label="ambiguous" valuePropName="checked">
                      <Switch />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="reviewed" label="已复核" valuePropName="checked">
                      <Switch />
                    </Form.Item>
                  </Col>
                </Row>
                <Form.Item name="note" label="备注">
                  <Input.TextArea rows={2} />
                </Form.Item>
                <Form.Item name="reviewed_by" label="复核人">
                  <Input />
                </Form.Item>
                <Button
                  type="primary"
                  block
                  icon={<SaveOutlined />}
                  loading={saving}
                  onClick={() => void save()}
                >
                  保存标签
                </Button>
              </Form>
            </Card>

            <Card title="三方结论对照">
              <Table
                rowKey="approach"
                size="small"
                className="compact-table"
                columns={reportColumns}
                dataSource={detail.reports}
                pagination={false}
                scroll={{ x: 520 }}
              />
              {detail.verification?.recovered && (
                <Alert
                  style={{ marginTop: 12 }}
                  type="success"
                  showIcon
                  message="该案例已完成真实安装级恢复验证"
                />
              )}
            </Card>
          </Space>
        </div>
      ) : (
        <Alert type="info" message="请选择一条案例开始复核" />
      )}
    </div>
  );
}
