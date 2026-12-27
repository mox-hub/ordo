---
title: "Ordo"
description: "项目入口与文档导航"
id: "ROOT-README-001"
category: "meta"
status: "active"
version: "2.0.0"
created: "2026-02-21 00:00:00"
modified: "2026-12-27"
scope: "仓库读者（开发/产品/运维/AI协作）"
ai-session-types: "all"
ai-priority: "high"
ai-freshness: "daily"
ai-notify-on: "status-change,version-major"
ai-audiences: "session:all"
tags: "docs,index,readme"
---

# Ordo

Ordo 用于管理项目、工单、执行证据、人工决策、验收和发布。当前版本采用 affectUI 平铺工作区，外部 Agent 在自己的工具中执行，Ordo 记录交付过程和结果。

## 快速上手

1. 从 [Releases](https://github.com/mox-hub/ordo/releases) 下载已发布的 Windows 安装包，或使用下面的开发环境启动命令。
2. 选择工作区并登录。工作区允许注册时可使用邮箱注册。
3. 创建项目和工单，按需关联仓库。通过收件箱查看待决项，在验收页核对交付证据。
4. 在「发版交付」中查看版本范围和门禁。审批通过后需另行确认发布，完成部署后再登记结果。

## 开发环境

仓库使用 Node.js 22、pnpm 11 和 Git。已安装 Git for Windows 的开发者，请在 Git Bash 环境中运行需要调用 Bash 的离线 Git 测试。

```sh
pnpm install --frozen-lockfile
pnpm --filter server exec prisma generate
pnpm dev
```

默认前端地址为 `http://localhost:5173`，服务端监听 4300 端口。首次运行请参照 [服务端配置示例](apps/server/.env.example) 准备本地配置与数据库。

## 产品方向

[长期规划](docs/roadmap/ordo-roadmap.md) · [分阶段实施与验收](docs/roadmap/ordo-work.md) · [能力清单 v2](docs/01-需求/能力清单-v2.md) · [双产品协作约定](docs/roadmap/delivery-contract.md)

以上文件记录规划中的 AI 项目经理、团队协作、业务验收和可选的 Ordo Next 协作方式。当前实现与后续计划分别核对。

## 文档入口

- 架构总览：`architecture.md`
- AI 治理与会话入口：`AGENTS.md`
- 变更历史：`CHANGELOG.md`
- 产品需求：`docs/01-需求/产品需求文档-v3.md`（v2 仍存于同目录）
- 需求模块（按 Feature 拆分）：`docs/01-需求/需求模块/`
- 技术架构：`docs/02-架构设计/architecture/技术架构总览.md`
- 产品架构愿景：`docs/02-架构设计/architecture/产品架构愿景.md`
- 后端模块结构：`docs/02-架构设计/architecture/backend/modules.md`
- 前端模块结构：`docs/02-架构设计/architecture/frontend/modules.md`
- 控制面/运行时设计：`docs/02-架构设计/architecture/控制平面-本地运行时-v1.md`
- 交互式架构图表集：`docs/diagrams/`（含系统架构、模块依赖、主流程图）
- 当前实施路线见 [Ordo 路线图](docs/roadmap/ordo-roadmap.md)。早期路线保留作历史参考。

## 当前 Desktop 口径

- 当前主路线：Electron（`apps/desktop/electron/`，ADR-014；v0.6.2 起随安装包发布）
- 历史基线：Tauri 2（已随 ADR-014 剔除，仅存 CHANGELOG 与 docs/archive 历史记录）

## AI 会话入口

- 系统约束与治理契约：`AGENTS.md`
- 需求真相源：`docs/01-需求/产品需求文档-v3.md`
