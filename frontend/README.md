# Frontend (React + Vite + Ant Design)

面向非开发者的操作界面，用于浏览案例、查看诊断、人工复核、触发异步任务和管理来源。

## 页面

| 页面 | 路径 | 主要能力 |
|---|---|---|
| 总览 | `/` | 案例/报告/标签统计、三方准确率、最近任务 |
| 案例库 | `/cases` | 搜索、按优先级/结论/复核状态筛选 |
| 案例详情 | `/cases/:id` | 三方归因、requirements、原始日志、patch、Agent trace |
| 人工复核 | `/review` | 读日志、对照三方结论、写入 golden label |
| 任务中心 | `/jobs` | 轮询异步任务、重试、复制错误 |
| 数据来源 | `/sources` | 添加 GitHub URL、下载来源为新案例 |

## 按钮与后端接口

| 按钮 | 接口 |
|---|---|
| 刷新 | `GET /healthz`、`GET /api/stats`、`GET /api/cases` |
| 跑规则 / pip / LLM / Agent | `POST /api/cases/{id}/jobs`，`kind=rule/pip/llm/agent` |
| 验证修复 | `POST /api/cases/{id}/jobs`，`kind=verify` |
| 查看日志 / patch / trace | `GET /api/cases/{id}/log`、`/patch`、`/trace` |
| 保存标签 | `PUT /api/labels/{id}` |
| 添加来源 | `POST /api/sources` |
| 下载来源 | `POST /api/sources/download` |
| 任务轮询 | `GET /api/jobs/{id}` |

## 本地开发

先启动后端：

```powershell
cd ..
python -m uvicorn backend.main:app --port 8000
```

再启动前端：

```powershell
cd frontend
npm install
npm run dev
```

打开 <http://127.0.0.1:5173>。Vite 会把 `/api`、`/healthz`、`/docs` 代理到
`http://127.0.0.1:8000`。

## 构建

```powershell
npm run build
```

产物在 `dist/`。Docker 部署时由 `frontend/Dockerfile` 中的 nginx 托管，并把
`/api/` 反代到 compose 里的 `api:8000`。

## 设计取舍

- 异步任务统一采用 **202 + 轮询**，不假设 WebSocket。
- 高风险按钮（Agent、真实安装验证）带确认提示。
- 所有模型调用和 `.env` 都留在服务端，前端不接触 API Key。
- 当前没有登录与权限控制，只适合内网演示。
