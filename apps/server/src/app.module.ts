import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule } from './core/config/config.module';
import { CryptoModule } from './core/crypto/crypto.module';
import { LoggerModule } from './core/logger/logger.module';
import { TracingModule } from './core/tracing/tracing.module';
import { AuditModule } from './core/audit/audit.module';
import { MessageBusModule } from './core/message-bus/message-bus.module';
import { DatabaseModule } from './core/database/database.module';
import { I18nConfigModule } from './i18n';
import { AccessTokenModule } from './modules/auth/access-token.module';
import { AuthModule } from './modules/auth/auth.module';
import { ActivityModule } from './modules/activity/activity.module';
import { MetadataModule } from './modules/metadata/metadata.module';
import { ProjectModule } from './modules/project/project.module';
import { IssueModule } from './modules/issue/issue.module';
import { IssueTypeModule } from './modules/issue-type/issue-type.module';
import { IssueTemplateModule } from './modules/issue-template/issue-template.module';
import { IterationModule } from './modules/iteration/iteration.module';
import { UserModule } from './modules/user/user.module';
import { TeamModule } from './modules/team/team.module';
import { MailModule } from './modules/mail/mail.module';
import { AdminModule } from './modules/admin/admin.module';
import { WorkspaceModule } from './modules/workspace/workspace.module';
// ADR-023：WorkflowModule（冻结待删）已从注册摘除——引擎停用详见 workflow.module.ts
import { IntegrationModule } from './modules/integration/integration.module';
import { NotificationModule } from './modules/notification/notification.module';
import { SubscriptionModule } from './modules/subscription/subscription.module';
import { GitModule } from './modules/git/git.module';
import { ConfigModule as AppConfigModule } from './modules/config/config.module';
import { ArtifactModule } from './modules/artifact/artifact.module';
// 保留：全局仪表盘（默认钉住标签页 /app/projects/dashboard 的唯一供血端点）。
// 曾随 CAP-C-06 转 gap 一并列入删除范围，执行中发现保留页断链，2026-12-24 恢复；
// 其档案健康 / 剧本健康两卡只读聚合遗留数据，属 C-06 gap 范围，是否收窄待裁决。
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { EventsGateway } from './gateways/events.gateway';
// ADR-023：RuntimeModule / CliDispatchModule / CliProviderModule（守护进程 +
// 派发链 + CLI Provider 管理）已物理退役，从注册摘除
import { ExecutionModule } from './modules/execution/execution.module';
import { TrustModule } from './modules/trust/trust.module';
import { AcceptanceModule } from './modules/acceptance/acceptance.module';
import { McpServerModule } from './modules/mcp-server/mcp-server.module';
import { ProjectRoleModule } from './modules/role/project-role.module';
import { DecisionModule } from './modules/decision/decision.module';
import { SearchModule } from './modules/search/search.module';
import { CollaborationModule } from './modules/collaboration/collaboration.module';
import { ContractModule } from './modules/contract/contract.module';
import { ReleaseModule } from './modules/release/release.module';
import { EnvironmentModule } from './modules/environment/environment.module';

// Common infrastructure
import {
  GlobalExceptionFilter,
  LoggingInterceptor,
  TransformInterceptor,
  JwtAuthGuard,
  RateLimitGuard,
  CsrfConfig,
} from './common';
import { throttlerConfig } from './common/throttler/throttler.config';
import { ScheduleModule } from '@nestjs/schedule';

@Module({
  imports: [
    // 兜底改造批 2：执行悬挂对账 cron（ExecutionReconcileService @Interval）
    ScheduleModule.forRoot(),
    ConfigModule,
    CryptoModule,
    LoggerModule,
    TracingModule,
    AuditModule,
    MessageBusModule,
    DatabaseModule,
    I18nConfigModule,
    AccessTokenModule,
    AuthModule,
    ActivityModule,
    MetadataModule,
    ProjectModule,
    IssueModule,
    IssueTypeModule,
    IssueTemplateModule,
    IterationModule,
    UserModule,
    TeamModule,
    MailModule,
    AdminModule,
    WorkspaceModule,
    IntegrationModule,
    NotificationModule,
    SubscriptionModule,
    GitModule,
    AppConfigModule,
    throttlerConfig,
    ExecutionModule,
    TrustModule,
    AcceptanceModule,
    ArtifactModule,
    DashboardModule,
    McpServerModule,
    EnvironmentModule,
    ProjectRoleModule,
    DecisionModule,
    SearchModule,
    ContractModule,
    ReleaseModule,
    CollaborationModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    EventsGateway,
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: TransformInterceptor,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
    CsrfConfig,
  ],
})
export class AppModule {}
