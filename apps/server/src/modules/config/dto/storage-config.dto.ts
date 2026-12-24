/**
 * 本地存储配置响应 DTO（自 document 模块迁入，ADR-023；响应形状不变）
 */
import { ApiProperty } from '@nestjs/swagger';

export class StorageConfigResponseDto {
  @ApiProperty({ type: String })
  basePath: string;

  @ApiProperty({ type: Boolean })
  autoSync: boolean;

  @ApiProperty({ type: Boolean })
  syncOnUpdate: boolean;

  @ApiProperty({ type: String, enum: ['md', 'mdx'] })
  fileExtension: string;

  @ApiProperty({ type: String })
  defaultSubfolder: string;

  @ApiProperty({ type: Boolean })
  forceFileSync: boolean;
}

export class StoredFileMetaResponseDto {
  @ApiProperty({ type: String })
  documentId: string;

  @ApiProperty({ type: String })
  fileName: string;

  @ApiProperty({ type: String })
  fullPath: string;

  @ApiProperty({ type: Number })
  size: number;

  @ApiProperty({ type: String, format: 'date-time' })
  modifiedAt: string;
}

export class DefaultPathResponseDto {
  @ApiProperty({ type: String })
  path: string;
}
