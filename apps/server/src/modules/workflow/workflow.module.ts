/**
 * WorkflowModule（CAP-A-11 基座 + CAP-S-03 v2 引擎）——持久执行引擎。
 *
 * ADR-023（冻结待删）：引擎已与 ai-hub（AdapterRegistry/UsagePricing/
 * QuickJudge）、cli-dispatch 派发链解耦——llm / agent / judge 三类节点在
 * 定义校验阶段即拒绝（已停用）；human / condition / action / fan-out /
 * loop / wait 等确定性节点语义不变。模块从 app.module 摘除后整体停用。
 */

import { Module } from '@nestjs/common';
import { WorkflowController } from './workflow.controller';
import { WorkflowService } from './workflow.service';
import { WorkflowCompilerService } from './workflow-compiler.service';
import { WorkflowV2EngineService } from './workflow-v2.engine.service';
import { MessageBusModule } from '../../core/message-bus/message-bus.module';

@Module({
  imports: [MessageBusModule],
  controllers: [WorkflowController],
  providers: [
    WorkflowService,
    WorkflowCompilerService,
    WorkflowV2EngineService,
  ],
  exports: [WorkflowService],
})
export class WorkflowModule {}
