---
title: "API 完成度与 e2e 覆盖审计"
description: "生成：2026-12-24T13:16:11.683Z | 事实来源：openapi.json + apps/server/test/*.e2e-spec.ts | 命令：`pnpm api:audit`"
category: roadmap
status: reference
version: 1.0.0
created: 2026-10-28
modified: 2026-10-28
---
# API 完成度与 e2e 覆盖审计

> 生成：2026-12-24T13:16:11.683Z　|　事实来源：openapi.json + apps/server/test/*.e2e-spec.ts　|　命令：`pnpm api:audit`

**Endpoint 总数 340，e2e 已覆盖 330（97.1%），未覆盖 10**

| 模块(tag) | 总数 | 已覆盖 | 覆盖率 |
|-----------|------|--------|--------|
| Projects | 30 | 30 | 100% |
| Acceptance | 29 | 29 | 100% |
| Git | 25 | 25 | 100% |
| Execution | 21 | 21 | 100% |
| Tasks | 19 | 19 | 100% |
| Teams | 18 | 18 | 100% |
| Members | 15 | 15 | 100% |
| Releases | 14 | 14 | 100% |
| Auth | 13 | 13 | 100% |
| Metadata | 11 | 11 | 100% |
| Artifacts | 9 | 0 | 0% |
| Task Assignees | 9 | 9 | 100% |
| Workspaces | 9 | 9 | 100% |
| Integration | 8 | 8 | 100% |
| Decisions | 7 | 7 | 100% |
| Admin | 7 | 7 | 100% |
| Integration / GitHub | 7 | 7 | 100% |
| Collaboration | 7 | 7 | 100% |
| Task Templates | 6 | 6 | 100% |
| Users | 6 | 6 | 100% |
| MCP Servers | 6 | 6 | 100% |
| Project Roles | 6 | 6 | 100% |
| Activities | 5 | 5 | 100% |
| Mentions | 5 | 5 | 100% |
| Notification | 5 | 5 | 100% |
| OAuth2 | 4 | 4 | 100% |
| Project Modules | 4 | 4 | 100% |
| Contract | 4 | 4 | 100% |
| IssueType | 4 | 4 | 100% |
| Document Storage | 4 | 4 | 100% |
| Iterations | 3 | 3 | 100% |
| Subscriptions | 3 | 3 | 100% |
| Config | 3 | 3 | 100% |
| Dashboard | 3 | 3 | 100% |
| MCP Server | 3 | 3 | 100% |
| Health | 2 | 2 | 100% |
| Invites | 2 | 2 | 100% |
| Mail | 2 | 2 | 100% |
| Search | 1 | 0 | 0% |
| Environment | 1 | 1 | 100% |

## 未覆盖 endpoint（测试缺口清单）

- [ ] `GET /_api/artifacts`（Artifacts）
- [ ] `GET /_api/artifacts/:p`（Artifacts）
- [ ] `PUT /_api/artifacts/:p`（Artifacts）
- [ ] `DELETE /_api/artifacts/:p`（Artifacts）
- [ ] `GET /_api/artifacts/:p/versions`（Artifacts）
- [ ] `POST /_api/artifacts/:p/versions`（Artifacts）
- [ ] `GET /_api/artifacts/:p/raw`（Artifacts）
- [ ] `GET /_api/artifacts/:p/source`（Artifacts）
- [ ] `POST /_api/artifacts/upload`（Artifacts）
- [ ] `GET /_api/search`（Search）
