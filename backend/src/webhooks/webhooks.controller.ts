import { BadRequestException, Body, Controller, Headers, Inject, Post } from '@nestjs/common';
import { Public } from '../auth/authz';
import { PAYMENT_PROVIDER, PaymentProviderService } from '../payment-providers/payment-provider.interface';
import { PalmPayWebhookBody, WebhooksService } from './webhooks.service';

/**
 * Inbound webhooks from the licensed partner. The provider's signature is checked first; applying the
 * event (idempotently, by its own reference id) lives in WebhooksService.
 *
 * Today this is wired to the mock PalmPay provider. Swapping in the real PalmPay integration should only
 * mean: verify the real signature header, and map their real event names/payload shape onto the same calls.
 */
@Controller('webhooks')
export class WebhooksController {
  constructor(
    private readonly webhooks: WebhooksService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProviderService,
  ) {}

  @Public() // authenticated by the provider's signature, not a user session
  @Post('palmpay')
  async handlePalmPay(@Body() body: PalmPayWebhookBody, @Headers() headers: Record<string, string>) {
    if (!this.provider.verifyWebhookSignature(JSON.stringify(body), headers)) {
      throw new BadRequestException('Invalid webhook signature');
    }
    return this.webhooks.receive(body);
  }
}
