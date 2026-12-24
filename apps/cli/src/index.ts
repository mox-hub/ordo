#!/usr/bin/env node
/**
 * ordo CLI 入口（瘦客户端直连后端 REST）
 *
 * ADR-023：守护进程（ordo-runtime）与执行类命令（daemon/run/execution/
 * task/acceptance/git/team/document/mainline/runtime）随派发链退役删除；
 * 保留连接类瘦命令：auth / config / workspace / project / mcp / api。
 */
import { Command } from 'commander';
import { OrdoError } from '@ordo/shared';
import { registerAuthCommands } from './commands/auth';
import { registerConfigCommands } from './commands/config';
import { registerWorkspaceCommands } from './commands/workspace';
import { registerApiCommands } from './commands/api';
import { registerProjectCommands } from './commands/project';
import { registerMcpCommands } from './commands/mcp';

async function main() {
  const program = new Command();

  program
    .name('ordo')
    .description('Ordo CLI（瘦客户端直连后端 REST）')
    .version('0.1.0')
    .option('--backend <url>', '后端地址（覆盖配置）')
    .option('--workspace <id>', '工作区 id（注入 x-workspace-id）')
    .option('--json', '以 JSON 输出')
    .option('--profile <name>', '配置档案名（默认 default）');

  registerAuthCommands(program);
  registerConfigCommands(program);
  registerWorkspaceCommands(program);
  registerApiCommands(program);
  registerProjectCommands(program);
  registerMcpCommands(program);

  await program.parseAsync(process.argv);
}

main().catch((err: unknown) => {
  const ordoErr =
    err instanceof OrdoError
      ? err
      : new OrdoError(err instanceof Error ? err.message : String(err));
  console.error(`错误：${ordoErr.message}`);
  if (ordoErr.backendErrorCode) {
    console.error(`后端错误码：${ordoErr.backendErrorCode}`);
  }
  process.exit(ordoErr.exitCode);
});
