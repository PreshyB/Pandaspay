import { BadRequestException, Body, Controller, Get, Param, Put } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuthUser, assertIs, assertSelf, CurrentUser } from '../auth/authz';
import { PayoutAccountDto } from './dto/payout-account.dto';
import { RefundAccount } from './payout.entities';

const mask = (n: string) => `••••${n.slice(-4)}`;

/** A buyer's refund account. Any signed-in user can have one, and only they can read or change it. */
@Controller('refund-account')
export class RefundAccountController {
  constructor(
    @InjectRepository(RefundAccount) private readonly accounts: Repository<RefundAccount>,
    private readonly audit: AuditService,
  ) {}

  private view(a: RefundAccount | null) {
    return a ? { bankName: a.bankName, accountName: a.accountName, accountNumberMasked: mask(a.accountNumber), nameVerified: a.nameVerified } : null;
  }

  @Get(':userId')
  async get(@Param('userId') userId: string, @CurrentUser() user?: AuthUser) {
    assertSelf(user, userId);
    return this.view(await this.accounts.findOneBy({ userId }));
  }

  @Put(':userId')
  async save(@Param('userId') userId: string, @Body() body: PayoutAccountDto, @CurrentUser() user?: AuthUser) {
    assertIs(user, userId);
    const bankName = body.bankName.trim();
    const accountName = body.accountName.trim();
    const accountNumber = body.accountNumber.replace(/\s/g, '');
    if (!bankName || !accountName) throw new BadRequestException('Enter the bank and the name on the account.');
    if (!/^\d{10}$/.test(accountNumber)) throw new BadRequestException('A Nigerian account number has 10 digits.');
    const existing = await this.accounts.findOneBy({ userId });
    const saved = await this.accounts.save(this.accounts.create({ ...existing, userId, bankName, accountName, accountNumber, nameVerified: false }));
    await this.audit.record({
      actorId: userId,
      action: existing ? 'REFUND_ACCOUNT_CHANGED' : 'REFUND_ACCOUNT_SET',
      targetType: 'user',
      targetId: userId,
      details: { bankName, last4: accountNumber.slice(-4) },
    });
    return this.view(saved);
  }
}
