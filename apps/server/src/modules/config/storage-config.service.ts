import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../core/database/prisma.service';
import * as fs from 'node:fs/promises';

const pathExists = (p: string): Promise<boolean> =>
  fs.stat(p).then(
    () => true,
    () => false,
  );
import * as path from 'path';
import * as os from 'os';

export interface StorageConfig {
  basePath: string;
  autoSync: boolean;
  syncOnUpdate: boolean;
  fileExtension: 'md' | 'mdx';
  defaultSubfolder: string;
  forceFileSync: boolean;
}

export interface StoredFileMeta {
  documentId: string;
  fileName: string;
  fullPath: string;
  size: number;
  modifiedAt: Date;
}

// appConfig 存量键保持原值（前端设置页「存储」分区的读写键），迁移只换宿主模块不改键
const STORAGE_CONFIG_KEY = 'document.storage.config';
const STORAGE_SCOPE = 'global';

function defaultStorageConfig(): StorageConfig {
  const homeDir = os.homedir();
  return {
    // TODO(P0-2 数据迁移)：默认文档库仍落 ~/agent-project-manager/documents；
    // 改为 ~/.ordo 属于数据迁移（需旧目录检测→迁移/软链），勿裸改。见品牌命名方案-v1 §六 高风险项
    basePath: path.join(homeDir, 'agent-project-manager', 'documents'),
    autoSync: false,
    syncOnUpdate: true,
    fileExtension: 'md',
    defaultSubfolder: '',
    forceFileSync: true,
  };
}

/**
 * 本地存储配置（自 document 模块迁入，ADR-023；URL /documents/storage/* 不变）。
 * 只管配置面（config/default-path/files 列表）；文档内容读写链路
 * （saveMarkdown/loadMarkdown/deleteMarkdown）已随文档模块退役一并移除。
 */
@Injectable()
export class StorageConfigService {
  private readonly logger = new Logger(StorageConfigService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async getConfig(): Promise<StorageConfig> {
    const record = await this.prisma.appConfig.findFirst({
      where: { key: STORAGE_CONFIG_KEY, scope: STORAGE_SCOPE },
    });
    if (!record) {
      return defaultStorageConfig();
    }
    const value = (record.value ?? {}) as Partial<StorageConfig>;
    return { ...defaultStorageConfig(), ...value };
  }

  async updateConfig(updates: Partial<StorageConfig>): Promise<StorageConfig> {
    const current = await this.getConfig();
    const next: StorageConfig = { ...current, ...updates };

    if (next.basePath && !path.isAbsolute(next.basePath)) {
      throw new BadRequestException('basePath must be an absolute path');
    }

    await this.prisma.appConfig.upsert({
      where: { id: this.configRecordId() },
      create: {
        id: this.configRecordId(),
        key: STORAGE_CONFIG_KEY,
        scope: STORAGE_SCOPE,
        value: next as any,
        description: 'Document storage configuration',
      },
      update: { value: next as any, updatedAt: new Date() },
    });

    return next;
  }

  async detectDefaultPath(): Promise<string> {
    const home = os.homedir();
    const candidates = [
      path.join(home, 'Documents', 'Ordo-Documents'),
      path.join(home, 'Ordo-Documents'),
      path.join(home, 'agent-project-manager', 'documents'),
    ];
    for (const candidate of candidates) {
      try {
        if (await pathExists(candidate)) {
          return candidate;
        }
      } catch {
        // ignore
      }
    }
    return defaultStorageConfig().basePath;
  }

  async listMarkdownFiles(): Promise<StoredFileMeta[]> {
    const cfg = await this.getConfig();
    if (!(await pathExists(cfg.basePath))) {
      return [];
    }
    const targetDir = cfg.defaultSubfolder
      ? path.join(cfg.basePath, cfg.defaultSubfolder)
      : cfg.basePath;
    if (!(await pathExists(targetDir))) {
      return [];
    }
    const ext = cfg.fileExtension;
    const files = await fs.readdir(targetDir);
    const matched = files.filter((f) => f.endsWith(`.${ext}`));
    const metas: StoredFileMeta[] = [];
    for (const fileName of matched) {
      const fullPath = path.join(targetDir, fileName);
      try {
        const stats = await fs.stat(fullPath);
        const match = fileName.match(/^(.+)_/);
        metas.push({
          documentId: match ? match[1] : fileName,
          fileName,
          fullPath,
          size: stats.size,
          modifiedAt: stats.mtime,
        });
      } catch (err) {
        this.logger.warn(`Failed to stat file: ${fullPath} - ${err}`);
      }
    }
    return metas;
  }

  private configRecordId(): string {
    return `appconfig_${STORAGE_SCOPE}_${STORAGE_CONFIG_KEY}`;
  }
}
