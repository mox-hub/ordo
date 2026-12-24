/**
 * Trust Module —— 信任档案与评估（ADR-023 后保留：GitHub PR 结局回灌是
 * 信任账剩下的真实输入；三级授权口径/纯函数保留）。
 */

import { Module } from '@nestjs/common';
import { TrustService } from './trust.service';

@Module({
  providers: [TrustService],
  exports: [TrustService],
})
export class TrustModule {}
