---
title: "Agent Project Manager"
description: "项目入口与文档导航"
id: "ROOT-README-001"
category: "meta"
status: "active"
version: "2.0.0"
created: "2026-02-21 00:00:00"
modified: "2026-08-05"
scope: "仓库读者（开发/产品/运维/AI协作）"
ai-session-types: "all"
ai-priority: "high"
ai-freshness: "daily"
ai-notify-on: "status-change,version-major"
ai-audiences: "session:all"
tags: "docs,index,readme"
---

# Ordo · AI 项目经理与团队协作

面向想要把一个想法做成可用成果的项目负责人。Ordo 负责需求澄清、计划、团队跟进、成果体验与业务验收。专业开发者可选用独立的 Ordo Next。

[长期规划](docs/roadmap/ordo-roadmap.md) · [分阶段实施与验收](docs/roadmap/ordo-work.md) · [能力清单 v2](docs/01-需求/能力清单-v2.md) · [双产品协作约定](docs/roadmap/delivery-contract.md)

以上是 2026-12-27 确认的产品方向与后续评审方案。下文 APM 为本分支原有的工程命名。现有模块、启动步骤和历史能力卡仍按各自版本核对。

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
