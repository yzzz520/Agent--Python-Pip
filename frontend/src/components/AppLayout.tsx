import {
  ApiOutlined,
  AuditOutlined,
  CloudServerOutlined,
  DashboardOutlined,
  FileSearchOutlined,
  GithubOutlined,
  ThunderboltOutlined
} from "@ant-design/icons";
import { Button, Layout, Menu, Space, Tag, Typography } from "antd";
import { Link, Outlet, useLocation } from "react-router-dom";

const { Sider, Header, Content, Footer } = Layout;

const items = [
  { key: "/", icon: <DashboardOutlined />, label: "总览" },
  { key: "/cases", icon: <FileSearchOutlined />, label: "案例库" },
  { key: "/review", icon: <AuditOutlined />, label: "人工复核" },
  { key: "/jobs", icon: <ThunderboltOutlined />, label: "任务中心" },
  { key: "/sources", icon: <CloudServerOutlined />, label: "数据来源" }
];

const titles: Record<string, string> = {
  "/": "总览",
  "/cases": "案例库",
  "/review": "人工复核",
  "/jobs": "任务中心",
  "/sources": "数据来源"
};

export default function AppLayout() {
  const location = useLocation();
  const selected =
    items
      .filter((item) => item.key !== "/" && location.pathname.startsWith(item.key))
      .map((item) => item.key)[0] ?? "/";
  const title = location.pathname.startsWith("/cases/") ? "案例详情" : titles[selected];

  return (
    <Layout className="app-shell">
      <Sider className="app-sider" width={220} theme="light" breakpoint="lg" collapsedWidth="0">
        <div className="brand">
          <div className="brand-mark">PA</div>
          <div>
            <div className="brand-title">PipAttr</div>
            <div className="brand-sub">依赖失败归因平台</div>
          </div>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[selected]}
          items={items.map((item) => ({
            key: item.key,
            icon: item.icon,
            label: <Link to={item.key}>{item.label}</Link>
          }))}
        />
        <div className="sider-foot">
          <Tag color="blue">v1.0.0</Tag>
          <span>Agent + Harness</span>
        </div>
      </Sider>
      <Layout>
        <Header className="app-header">
          <div>
            <Typography.Title level={4} className="header-title">
              {title}
            </Typography.Title>
            <div className="header-sub">Python 依赖安装失败的诊断、评测与自动恢复</div>
          </div>
          <Space>
            <Button icon={<ApiOutlined />} href="/docs" target="_blank">
              API 文档
            </Button>
            <Button icon={<GithubOutlined />} href="https://github.com/yzzz520/Agent--Python-Pip" target="_blank">
              GitHub
            </Button>
          </Space>
        </Header>
        <Content className="app-content">
          <Outlet />
        </Content>
        <Footer className="app-footer">
          规则基线 / 单步 LLM / 工具调用 Agent · 数据可复现 · human-in-the-loop
        </Footer>
      </Layout>
    </Layout>
  );
}
