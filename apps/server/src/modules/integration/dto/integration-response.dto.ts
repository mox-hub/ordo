/**
 * Integration 配置 / 外链 / 同步日志响应 DTO
 * （ADR-023：Linear 探测响应 DTO 随 Linear provider 退役删除）
 */
import { ApiProperty } from '@nestjs/swagger';

export class IntegrationConfigResponseDto {
  @ApiProperty({ type: String })
  id: string;

  @ApiProperty({ type: String })
  provider: string;

  @ApiProperty({ type: String })
  scope: string;

  @ApiProperty({ type: String, nullable: true })
  projectId: string | null;

  @ApiProperty({ type: String })
  name: string;

  @ApiProperty({ type: Boolean })
  enabled: boolean;

  @ApiProperty({ type: String, nullable: true })
  status: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastSyncAt: string | null;

  @ApiProperty({ type: String, nullable: true })
  errorMessage: string | null;

  @ApiProperty({ type: Object, additionalProperties: true, nullable: true })
  metadata: Record<string, unknown> | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: string;

  @ApiProperty({ type: String, nullable: true })
  createdBy: string | null;
}

export class ExternalIssueLinkResponseDto {
  @ApiProperty({ type: String })
  id: string;

  @ApiProperty({ type: String })
  projectId: string;

  @ApiProperty({ type: String, nullable: true })
  issueId: string | null;

  @ApiProperty({ type: String })
  provider: string;

  @ApiProperty({ type: String })
  externalId: string;

  @ApiProperty({ type: String })
  url: string;

  @ApiProperty({ type: String, nullable: true })
  summary: string | null;

  @ApiProperty({ type: String, nullable: true })
  status: string | null;

  @ApiProperty({ type: Object, additionalProperties: true, nullable: true })
  metadata: Record<string, unknown> | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt: string;
}

export class IntegrationSyncLogResponseDto {
  @ApiProperty({ type: String })
  id: string;

  @ApiProperty({ type: String })
  integrationId: string;

  @ApiProperty({ type: String, nullable: true })
  projectId: string | null;

  @ApiProperty({ type: String })
  resourceType: string;

  @ApiProperty({ type: String, nullable: true })
  resourceId: string | null;

  @ApiProperty({ type: String })
  action: string;

  @ApiProperty({ type: String, nullable: true })
  direction: string | null;

  @ApiProperty({ type: String })
  status: string;

  @ApiProperty({ type: String, nullable: true })
  message: string | null;

  @ApiProperty({ type: Object, additionalProperties: true, nullable: true })
  payload: Record<string, unknown> | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;
}
