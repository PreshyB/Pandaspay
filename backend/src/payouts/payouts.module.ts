import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentsModule } from '../payments/payments.module';
import { PayoutAccount, PayoutRequest, RefundAccount } from './payout.entities';
import { RefundAccountController } from './refund-account.controller';
import { PayoutsController } from './payouts.controller';
import { PayoutsService } from './payouts.service';

@Module({
  imports: [TypeOrmModule.forFeature([PayoutAccount, PayoutRequest, RefundAccount]), PaymentsModule],
  providers: [PayoutsService],
  controllers: [PayoutsController, RefundAccountController],
})
export class PayoutsModule {}
