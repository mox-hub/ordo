import { Controller, Get, Put, Body } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
} from '@nestjs/swagger';
import {
  StorageConfigService,
  type StorageConfig,
  type StoredFileMeta,
} from './storage-config.service';
import {
  DefaultPathResponseDto,
  StorageConfigResponseDto,
  StoredFileMetaResponseDto,
} from './dto/storage-config.dto';

/**
 * 本地存储配置端点（自 document 模块迁入，ADR-023）。
 * URL 前缀保持 documents/storage——前端设置页「存储」分区零改动。
 */
@ApiTags('Document Storage')
@ApiBearerAuth('JWT-auth')
@Controller('documents/storage')
export class StorageConfigController {
  constructor(private readonly storage: StorageConfigService) {}

  @Get('config')
  @ApiOperation({ summary: 'Get document storage configuration' })
  @ApiOkResponse({ type: StorageConfigResponseDto, description: '存储配置' })
  async getConfig(): Promise<StorageConfig> {
    return this.storage.getConfig();
  }

  @Put('config')
  @ApiOperation({ summary: 'Update document storage configuration' })
  @ApiOkResponse({ type: StorageConfigResponseDto, description: '更新成功' })
  async updateConfig(
    @Body() updates: Partial<StorageConfig>,
  ): Promise<StorageConfig> {
    return this.storage.updateConfig(updates);
  }

  @Get('default-path')
  @ApiOperation({ summary: 'Detect default storage path' })
  @ApiOkResponse({ type: DefaultPathResponseDto, description: '默认路径' })
  async getDefaultPath(): Promise<{ path: string }> {
    const p = await this.storage.detectDefaultPath();
    return { path: p };
  }

  @Get('files')
  @ApiOperation({ summary: 'List all storage files' })
  @ApiOkResponse({
    type: [StoredFileMetaResponseDto],
    description: '本地 markdown 文件列表',
  })
  async listFiles(): Promise<StoredFileMeta[]> {
    return this.storage.listMarkdownFiles();
  }
}
