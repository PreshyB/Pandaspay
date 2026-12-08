import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/authz';
import { feeRates, protectionWindowHours } from '../common/fees';

/** Settings the apps show before anyone signs in: PayTight's fees and the protection window. */
@Controller('public-config')
export class PublicConfigController {
  @Public()
  @Get()
  get() {
    const r = feeRates();
    return { buyerFeeBps: r.buyerBps, sellerFeeBps: r.sellerBps, protectionWindowHours: protectionWindowHours() };
  }
}
