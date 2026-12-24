import {
  IsString,
  IsEnum,
  IsOptional,
  IsBoolean,
  IsObject,
  IsIn,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum IntegrationScope {
  GLOBAL = 'global',
  PROJECT = 'project',
}

// ADR-023：Linear 随 Linear provider 退役从 provider 枚举移除（存量 linear
// 配置行保留为只读遗留数据）。
export const INTEGRATION_PROVIDERS = [
  'github',
  'gitlab',
  'jira',
  'slack',
  'discord',
  'notion',
  'figma',
  'sentry',
] as const;

/**
 * Generic config payload for integrations.
 */
export class GenericConfigPayload {
  @ApiProperty({ description: 'Provider-specific tokens (will be encrypted)' })
  @IsObject()
  config: Record<string, any>;
}

export class CreateIntegrationConfigDto {
  @ApiProperty({
    description: 'Integration provider',
    enum: INTEGRATION_PROVIDERS as unknown as string[],
    example: 'github',
  })
  @IsIn(INTEGRATION_PROVIDERS as unknown as string[])
  provider: (typeof INTEGRATION_PROVIDERS)[number];

  @ApiProperty({
    description: 'Integration scope',
    enum: IntegrationScope,
    example: IntegrationScope.PROJECT,
  })
  @IsEnum(IntegrationScope)
  scope: IntegrationScope;

  @ApiProperty({
    description: 'Project ID (required if scope is PROJECT)',
    example: 'project-123',
    required: false,
  })
  @IsOptional()
  @IsString()
  projectId?: string;

  @ApiProperty({
    description: 'Integration name',
    example: 'GitHub Workspace',
  })
  @IsString()
  name: string;

  @ApiProperty({
    description: 'Whether the integration is enabled',
    example: true,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiProperty({
    description:
      'Provider-specific configuration (validated server-side per provider)',
  })
  @IsObject()
  config: any;

  @ApiProperty({
    description: 'Additional metadata',
    required: false,
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}
