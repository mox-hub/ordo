import { Module } from '@nestjs/common';
import { ArtifactController } from './artifact.controller';
import { ArtifactUploadController } from './artifact-upload.controller';
import { ArtifactService } from './artifact.service';
import { ArtifactRegistryService } from './artifact-registry.service';
import { ArtifactStorageService } from './artifact-storage.service';
import { ArtifactSourceService } from './artifact-source.service';

/**
 * 产物管理（CAP-A-32）：统一产物层——upload 人工上传 / execution 执行产物
 * 双源登记（document 文档挂接源已随文档模块退役，ADR-023），
 * 受管存储 + 版本账 + raw 预览。
 */
@Module({
  controllers: [ArtifactController, ArtifactUploadController],
  providers: [
    ArtifactService,
    ArtifactRegistryService,
    ArtifactStorageService,
    ArtifactSourceService,
  ],
  exports: [
    ArtifactRegistryService,
    ArtifactStorageService,
    ArtifactSourceService,
  ],
})
export class ArtifactModule {}
