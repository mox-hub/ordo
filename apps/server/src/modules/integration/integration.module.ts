import { Module, forwardRef } from '@nestjs/common';
import { IntegrationController } from './integration.controller';
import { IntegrationService } from './integration.service';
import { GitHubModule } from './providers/github/github.module';

// ADR-023：LinearModule（providers/linear）随 Linear 集成退役移除。
@Module({
  imports: [forwardRef(() => GitHubModule)],
  controllers: [IntegrationController],
  providers: [IntegrationService],
  exports: [IntegrationService],
})
export class IntegrationModule {}
