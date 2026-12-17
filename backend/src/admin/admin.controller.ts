import { Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthUser, CurrentUser, Roles } from '../auth/authz';
import { UserRole } from '../users/user.entity';
import { AdminService } from './admin.service';

/** Admin-only views for running PayTight day to day. Read-only apart from replaying a stuck webhook. */
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly auth: AuthService,
    private readonly auditLog: AuditService,
  ) {}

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

  /** Everyone signed in right now. `?admins=true` narrows it to admin accounts. */
  @Get('sessions')
  sessions(@Query('admins') admins?: string) {
    return this.auth.listActiveSessions(admins === 'true');
  }

  @Post('sessions/:id/revoke')
  async revokeSession(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user?: AuthUser) {
    await this.auth.revokeSession(id, { id: user?.id ?? 'admin-test', ownerOnly: false });
    return { ok: true };
  }

  /** Signs a person out everywhere, for example when an account may be compromised. */
  @Post('users/:userId/revoke-sessions')
  async revokeAll(@Param('userId', new ParseUUIDPipe()) userId: string, @CurrentUser() user?: AuthUser) {
    const ended = await this.auth.revokeAllFor(userId);
    await this.auditLog.record({ actorId: user?.id ?? 'admin-test', action: 'USER_SIGNED_OUT_EVERYWHERE', targetType: 'user', targetId: userId, details: { ended } });
    return { ok: true, ended };
  }
}
