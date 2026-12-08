import { Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { Roles } from '../auth/authz';
import { UserRole } from '../users/user.entity';
import { AdminService } from './admin.service';

/** Admin-only views for running PayTight day to day. Read-only apart from replaying a stuck webhook. */
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('overview')
  overview() {
    return this.admin.overview();
  }

  @Get('webhooks')
  webhooks(@Query('view') view?: string) {
    return this.admin.listWebhooks(view === 'all' ? 'all' : 'failed');
  }

  @Post('webhooks/:id/replay')
  replay(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.admin.replayWebhook(id);
  }

  @Get('audit')
  audit(@Query('action') action?: string, @Query('actorId') actorId?: string, @Query('limit') limit?: string) {
    return this.admin.listAudit({ action: action || undefined, actorId: actorId || undefined, limit: limit ? Number(limit) : undefined });
  }
}
