import { Body, Controller, Get, Headers, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/user.entity';
import { ChangePasswordDto, PasswordLoginDto, RequestCodeDto, SetPasswordDto, VerifyCodeDto } from './dto/auth.dto';
import { AuthService } from './auth.service';
import { AuthUser, CurrentUser, Public } from './authz';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  @Public()
  @Post('request-code')
  requestCode(@Body() body: RequestCodeDto) {
    return this.auth.requestCode(body.email);
  }

  /** Sign in with an emailed code. */
  @Public()
  @Post('verify')
  verify(@Body() body: VerifyCodeDto, @Headers('user-agent') userAgent?: string) {
    return this.auth.verifyCode(body.email, body.code, { userAgent });
  }

  /** Sign in with email and password. */
  @Public()
  @Post('login')
  login(@Body() body: PasswordLoginDto, @Headers('user-agent') userAgent?: string) {
    return this.auth.loginWithPassword(body.email, body.password, { userAgent });
  }

  /** Create the password for a new account, or reset a forgotten one, using an emailed code. Signs the person in. */
  @Public()
  @Post('set-password')
  setPassword(@Body() body: SetPasswordDto, @Headers('user-agent') userAgent?: string) {
    return this.auth.setPasswordWithCode(body.email, body.code, body.password, { userAgent });
  }

  @Post('change-password')
  async changePassword(@Body() body: ChangePasswordDto, @CurrentUser() user?: AuthUser) {
    if (!user) return { ok: false };
    await this.auth.changePassword(user.id, user.sessionId, body.currentPassword, body.newPassword);
    return { ok: true };
  }

  @Post('logout')
  async logout(@CurrentUser() user?: AuthUser) {
    if (user?.sessionId) await this.auth.revokeSession(user.sessionId, { id: user.id, ownerOnly: true });
    return { ok: true };
  }

  @Get('sessions')
  sessions(@CurrentUser() user?: AuthUser) {
    return user ? this.auth.listOwnSessions(user.id, user.sessionId) : [];
  }

  @Post('sessions/:id/revoke')
  async revokeOwn(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() user?: AuthUser) {
    if (user) await this.auth.revokeSession(id, { id: user.id, ownerOnly: true });
    return { ok: true };
  }

  @Get('me')
  async me(@CurrentUser() user?: AuthUser) {
    if (!user) return null;
    const found = await this.users.findOneBy({ id: user.id });
    return found ? { ...found, hasPassword: await this.auth.hasPassword(user.id) } : null;
  }
}
