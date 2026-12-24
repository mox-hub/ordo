/**
 * Environment Module —— 本地基础环境检查（node/git）。
 *
 * ADR-023：cli-provider 依赖（AI CLI 探测）与 npm 系 AI CLI 按需安装作业
 * （CAP-A-30 环境自足）随派发链退役一并移除，仅保留通用环境检查。
 */

import { Module } from '@nestjs/common';
import { EnvironmentController } from './environment.controller';
import { EnvironmentService } from './environment.service';

@Module({
  controllers: [EnvironmentController],
  providers: [EnvironmentService],
  exports: [EnvironmentService],
})
export class EnvironmentModule {}
