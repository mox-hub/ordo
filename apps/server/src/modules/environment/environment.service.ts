/**
 * 本地基础环境检测服务。
 *
 * ADR-023：AI CLI 探测（原复用 cli-provider 的 detectAll）随派发链退役，
 * 仅保留 node/git 系统命令探测（shell:true + 5s 超时，spawn `--version`）。
 * 探测纯只读系统事实，不落库。
 */

import { Injectable } from '@nestjs/common';
import { spawn } from 'child_process';
import {
  ENVIRONMENT_TOOL_KEYS,
  EnvironmentToolDto,
  EnvironmentToolKey,
  EnvironmentReportDto,
} from './dto/environment.dto';

/** 探测超时 */
const DETECT_TIMEOUT_MS = 5000;

@Injectable()
export class EnvironmentService {
  async check(): Promise<EnvironmentReportDto> {
    const systemTools = await Promise.all(
      ENVIRONMENT_TOOL_KEYS.map((key) => this.detectSystemCommand(key)),
    );

    return {
      tools: systemTools,
      checkedAt: new Date().toISOString(),
    };
  }

  /** 系统命令探测：spawn `<cmd> --version`，退出码 0 且有 stdout 即已安装 */
  private detectSystemCommand(
    key: EnvironmentToolKey,
  ): Promise<EnvironmentToolDto> {
    return new Promise((resolve) => {
      let settled = false;
      const settle = (result: EnvironmentToolDto) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(result);
      };

      const proc = spawn(key, ['--version'], { shell: true });
      let version = '';
      let errorOutput = '';

      const timer = setTimeout(() => {
        proc.kill();
        settle({
          key,
          installed: false,
          version: null,
          error: 'Detection timeout',
        });
      }, DETECT_TIMEOUT_MS);

      proc.stdout?.on('data', (data: Buffer) => {
        version += data.toString();
      });
      proc.stderr?.on('data', (data: Buffer) => {
        errorOutput += data.toString();
      });
      proc.on('close', (code: number) => {
        if (code === 0 && version.trim()) {
          settle({
            key,
            installed: true,
            version: version.trim(),
            error: null,
          });
        } else {
          settle({
            key,
            installed: false,
            version: null,
            error:
              errorOutput.trim() || 'Command not found or failed to execute',
          });
        }
      });
      proc.on('error', (err: Error) => {
        settle({ key, installed: false, version: null, error: err.message });
      });
    });
  }
}
