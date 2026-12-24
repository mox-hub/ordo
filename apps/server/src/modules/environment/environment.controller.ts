/**
 * 本地基础环境端点（引导「环境检查」步骤/诊断消费）。
 *   GET  /_api/environment                 工具检测（node/git）
 *
 * ADR-023：AI CLI 探测（依赖 cli-provider 模块）与 npm 系 AI CLI 一键代装
 * （CAP-A-30）随派发链退役一并下线，仅保留通用环境检查。
 */

import { Controller, Get } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ApiStandardErrors } from '@/common/decorators/api-response.decorator';
import { EnvironmentService } from './environment.service';
import { EnvironmentReportDto } from './dto/environment.dto';

@ApiTags('Environment')
@ApiBearerAuth('JWT-auth')
@Controller('environment')
export class EnvironmentController {
  constructor(private readonly service: EnvironmentService) {}

  @Get()
  @ApiOperation({ summary: '本地基础环境检测（node/git）' })
  @ApiStandardErrors()
  @ApiOkResponse({
    type: EnvironmentReportDto,
    description: '工具的安装与版本状态',
  })
  async check(): Promise<EnvironmentReportDto> {
    return this.service.check();
  }
}
