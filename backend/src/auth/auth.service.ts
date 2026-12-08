import { BadRequestException, HttpException, HttpStatus, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { User, UserRole } from '../users/user.entity';
import { AuthUser } from './authz';
import { LoginCode } from './login-code.entity';
import { hashPassword, passwordProblem, verifyPassword } from './password';
import { AuthSession } from './session.entity';

const CODE_TTL_MS = 10 * 60 * 1000;
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Admin sessions are shorter: they can move money. */
const ADMIN_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_FAILED_LOGINS = 5;
const LOCK_MS = 15 * 60 * 1000;
const MAX_CODES_PER_WINDOW = 5;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

const b64 = (s: string) => Buffer.from(s).toString('base64url');

export const authEnforced = () =>
  process.env.AUTH_ENFORCED ? process.env.AUTH_ENFORCED === 'true' : process.env.NODE_ENV === 'production';

@Injectable()
export class AuthService {
  private readonly log = new Logger(AuthService.name);
  private readonly secret: string;

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(LoginCode) private readonly codes: Repository<LoginCode>,
    @InjectRepository(AuthSession) private readonly sessions: Repository<AuthSession>,
    private readonly audit: AuditService,
  ) {
    if (process.env.AUTH_SECRET) {
      this.secret = process.env.AUTH_SECRET;
    } else if (process.env.NODE_ENV === 'production') {
      throw new Error('AUTH_SECRET must be set in production');
    } else {
      this.secret = randomBytes(32).toString('hex');
      this.log.warn('AUTH_SECRET is not set: using a random one, so sign-ins reset when the server restarts.');
    }
  }

  private showDevCode() {
    return process.env.AUTH_DEV_OTP ? process.env.AUTH_DEV_OTP === 'true' : process.env.NODE_ENV !== 'production';
  }

  private hash(email: string, code: string) {
    return createHmac('sha256', this.secret).update(`code:${email}:${code}`).digest('hex');
  }

  private sign(payload: string) {
    return createHmac('sha256', this.secret).update(payload).digest('base64url');
  }

  private normalise(email: string) {
    return (email ?? '').trim().toLowerCase();
  }

  /**
   * Starts an email sign-in. The answer is the same whether or not the email has an account.
   * TODO: no email provider is wired up yet. Outside dev the code is logged for the operator, not delivered.
   */
  async requestCode(rawEmail: string): Promise<{ sent: true; devCode?: string }> {
    const email = this.normalise(rawEmail);
    if (!email.includes('@')) throw new HttpException('Enter a valid email address.', HttpStatus.BAD_REQUEST);

    const recent = await this.codes.count({ where: { email, createdAt: MoreThan(new Date(Date.now() - WINDOW_MS)) } });
    if (recent >= MAX_CODES_PER_WINDOW) {
      throw new HttpException('Too many codes requested. Try again in a few minutes.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const user = await this.users.findOneBy({ email });
    if (!user) return { sent: true };

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    await this.codes.save(
      this.codes.create({ email, codeHash: this.hash(email, code), expiresAt: new Date(Date.now() + CODE_TTL_MS) }),
    );
    if (this.showDevCode()) return { sent: true, devCode: code };
    this.log.warn(`Sign-in code for ${email} generated but no email provider is configured.`);
    return { sent: true };
  }

  /** Checks an emailed code and uses it up. Throws the same error for every kind of failure. */
  private async consumeCode(email: string, code: string): Promise<void> {
    const fail = () => new UnauthorizedException('That code is not right or has expired.');
    const entry = await this.codes.findOne({
      where: { email, expiresAt: MoreThan(new Date()) },
      order: { createdAt: 'DESC' },
    });
    if (!entry || entry.consumedAt || entry.attempts >= MAX_ATTEMPTS) throw fail();

    entry.attempts += 1;
    await this.codes.save(entry);

    const given = Buffer.from(this.hash(email, (code ?? '').trim()));
    const real = Buffer.from(entry.codeHash);
    if (given.length !== real.length || !timingSafeEqual(given, real)) throw fail();

    entry.consumedAt = new Date();
    await this.codes.save(entry);
  }

  /** Signs in with an emailed code (still available alongside the password). */
  async verifyCode(rawEmail: string, code: string, meta?: { userAgent?: string }): Promise<{ token: string; user: User }> {
    const email = this.normalise(rawEmail);
    await this.consumeCode(email, code);
    const user = await this.users.findOneBy({ email });
    if (!user) throw new UnauthorizedException('That code is not right or has expired.');
    return this.completeSignIn(user, 'EMAIL_CODE', meta);
  }

  /** Shared tail of every sign-in: name the first admins, record admin sign-ins, start a session. */
  private async completeSignIn(user: User, method: 'PASSWORD' | 'EMAIL_CODE', meta?: { userAgent?: string }) {
    // The first admins are named by the operator in ADMIN_EMAILS; nobody can sign themselves up as one.
    const admins = (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
    if (admins.includes(user.email.toLowerCase()) && !user.roles.includes(UserRole.ADMIN)) {
      user.roles = [...user.roles, UserRole.ADMIN];
      await this.users.save(user);
    }
    if (user.roles.includes(UserRole.ADMIN)) {
      await this.audit.record({ actorId: user.id, action: 'ADMIN_SIGNED_IN', targetType: 'user', targetId: user.id, details: { method } });
    }
    // Return a fresh copy so the password hash and lock state loaded for checking never reach the client.
    const clean = await this.users.findOneByOrFail({ id: user.id });
    return { token: await this.issueToken(clean, method, meta?.userAgent), user: clean };
  }

  /** The user with their password hash and lock state, which are normally never loaded. */
  private withSecrets(email: string) {
    return this.users
      .createQueryBuilder('u')
      .addSelect(['u.passwordHash', 'u.failedLogins', 'u.lockedUntil'])
      .where('u.email = :email', { email })
      .getOne();
  }

  /** Email and password. Five wrong tries in a row lock the account for 15 minutes. */
  async loginWithPassword(rawEmail: string, password: string, meta?: { userAgent?: string }): Promise<{ token: string; user: User }> {
    const email = this.normalise(rawEmail);
    const bad = () => new UnauthorizedException('That email and password do not match.');
    const user = await this.withSecrets(email);

    if (user?.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      throw new HttpException('Too many wrong passwords. Try again in 15 minutes, or reset your password with an emailed code.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const ok = await verifyPassword(password, user?.passwordHash); // does the same work even when there is no such account
    if (!user || !user.passwordHash || !ok) {
      if (user) {
        const failed = (user.failedLogins ?? 0) + 1;
        await this.users.update(user.id, failed >= MAX_FAILED_LOGINS ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } : { failedLogins: failed });
      }
      throw bad();
    }
    if (user.failedLogins || user.lockedUntil) await this.users.update(user.id, { failedLogins: 0, lockedUntil: null });
    return this.completeSignIn(user, 'PASSWORD', meta);
  }

  /** Creates or resets the password. The emailed code proves the email is theirs; every older sign-in is ended. */
  async setPasswordWithCode(rawEmail: string, code: string, password: string, meta?: { userAgent?: string }) {
    const email = this.normalise(rawEmail);
    const problem = passwordProblem(password, email);
    if (problem) throw new BadRequestException(problem);
    await this.consumeCode(email, code);
    const user = await this.users.findOneBy({ email });
    if (!user) throw new UnauthorizedException('That code is not right or has expired.');
    await this.users.update(user.id, { passwordHash: await hashPassword(password), failedLogins: 0, lockedUntil: null });
    await this.revokeAllFor(user.id);
    await this.audit.record({ actorId: user.id, action: 'PASSWORD_SET', targetType: 'user', targetId: user.id });
    return this.completeSignIn(user, 'PASSWORD', meta);
  }

  /** Signed in and knows the current password: change it and end every other sign-in. */
  async changePassword(userId: string, sessionId: string | undefined, current: string, next: string) {
    const user = await this.users.createQueryBuilder('u').addSelect('u.passwordHash').where('u.id = :id', { id: userId }).getOne();
    if (!user) throw new UnauthorizedException('Please sign in again.');
    if (!user.passwordHash) throw new BadRequestException('This account has no password yet. Set one with an emailed code.');
    if (!(await verifyPassword(current, user.passwordHash))) throw new UnauthorizedException('Your current password is not right.');
    const problem = passwordProblem(next, user.email);
    if (problem) throw new BadRequestException(problem);
    await this.users.update(user.id, { passwordHash: await hashPassword(next) });
    await this.revokeAllFor(user.id, sessionId); // keep this device signed in, end the rest
    await this.audit.record({ actorId: user.id, action: 'PASSWORD_CHANGED', targetType: 'user', targetId: user.id });
  }

  async hasPassword(userId: string): Promise<boolean> {
    const u = await this.users.createQueryBuilder('u').addSelect('u.passwordHash').where('u.id = :id', { id: userId }).getOne();
    return !!u?.passwordHash;
  }

  // ---- sessions -------------------------------------------------------------------------------

  async listOwnSessions(userId: string, currentId?: string) {
    const rows = await this.sessions.find({ where: { userId, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) }, order: { lastSeenAt: 'DESC' } });
    return rows.map((r) => ({ id: r.id, method: r.method, device: r.userAgent ?? null, createdAt: r.createdAt, lastSeenAt: r.lastSeenAt, expiresAt: r.expiresAt, current: r.id === currentId }));
  }

  /** Ends one session. `ownerId` limits it to that person's own sessions; admins pass nothing. */
  async revokeSession(id: string, actor: { id: string; ownerOnly: boolean }) {
    const session = await this.sessions.findOneBy({ id });
    if (!session || (actor.ownerOnly && session.userId !== actor.id)) throw new NotFoundException('Session not found.');
    if (!session.revokedAt) await this.sessions.update(id, { revokedAt: new Date() });
    await this.audit.record({
      actorId: actor.id,
      action: actor.ownerOnly ? 'SESSION_ENDED' : 'SESSION_ENDED_BY_ADMIN',
      targetType: 'user',
      targetId: session.userId,
      details: { sessionId: id },
    });
  }

  /** Ends every live session for a person, optionally keeping one. */
  async revokeAllFor(userId: string, exceptId?: string): Promise<number> {
    const live = await this.sessions.find({ where: { userId, revokedAt: IsNull() } });
    const ids = live.filter((s) => s.id !== exceptId).map((s) => s.id);
    for (const id of ids) await this.sessions.update(id, { revokedAt: new Date() });
    return ids.length;
  }

  /** Every live sign-in, for admins. `adminsOnly` narrows it to people who can move money. */
  async listActiveSessions(adminsOnly: boolean) {
    const rows = await this.sessions.find({ where: { revokedAt: IsNull(), expiresAt: MoreThan(new Date()) }, order: { lastSeenAt: 'DESC' }, take: 500 });
    const users = rows.length ? await this.users.findByIds([...new Set(rows.map((r) => r.userId))]) : [];
    const out = rows.map((r) => {
      const u = users.find((x) => x.id === r.userId);
      return {
        id: r.id,
        userId: r.userId,
        email: u?.email ?? null,
        fullName: u?.fullName ?? null,
        roles: u?.roles ?? [],
        method: r.method,
        device: r.userAgent ?? null,
        createdAt: r.createdAt,
        lastSeenAt: r.lastSeenAt,
        expiresAt: r.expiresAt,
      };
    });
    return adminsOnly ? out.filter((o) => o.roles.includes(UserRole.ADMIN)) : out;
  }

  /** Starts a session and returns the token that names it. Admin sessions are shorter. */
  async issueToken(user: User, method: string, userAgent?: string): Promise<string> {
    const ttl = user.roles.includes(UserRole.ADMIN) ? ADMIN_TOKEN_TTL_MS : TOKEN_TTL_MS;
    const now = new Date();
    const session = await this.sessions.save(
      this.sessions.create({ userId: user.id, method, userAgent: userAgent?.slice(0, 200) ?? null, lastSeenAt: now, expiresAt: new Date(now.getTime() + ttl) }),
    );
    const payload = b64(JSON.stringify({ sub: user.id, sid: session.id, exp: session.expiresAt.getTime() }));
    return `${payload}.${this.sign(payload)}`;
  }

  /** Returns the live user for a valid, unexpired token, otherwise null. Roles are read fresh each time. */
  async userFromToken(token: string): Promise<AuthUser | null> {
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const expected = Buffer.from(this.sign(payload));
    const given = Buffer.from(sig);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
    try {
      const { sub, sid, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sub: string; sid?: string; exp: number };
      if (!sub || !sid || typeof exp !== 'number' || exp < Date.now()) return null;
      // The session must still be live: signing out, a password change or an admin ending it stops the token at once.
      const session = await this.sessions.findOneBy({ id: sid });
      if (!session || session.userId !== sub || session.revokedAt || session.expiresAt.getTime() < Date.now()) return null;
      if (Date.now() - session.lastSeenAt.getTime() > 5 * 60 * 1000) await this.sessions.update(sid, { lastSeenAt: new Date() });
      const user = await this.users.findOneBy({ id: sub });
      return user ? { id: user.id, roles: user.roles, sessionId: sid } : null;
    } catch {
      return null;
    }
  }
}
