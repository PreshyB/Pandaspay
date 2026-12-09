import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaymentsService } from '../payments/payments.service';
import { PAYMENT_PROVIDER, PaymentProviderService } from '../payment-providers/payment-provider.interface';
import { ProviderWebhookEvent } from './entities/provider-webhook-event.entity';

export interface PalmPayWebhookBody {
  eventId: string;
  eventType: 'payment.confirmed' | 'payment.declined' | 'payout.executed' | 'refund.executed';
  providerTransactionRef?: string;
  paymentId?: string;
  [key: string]: unknown;
}

/**
 * Applies inbound provider events. Every delivery is stored first, keyed by the provider's own event id, so a
 * duplicate cannot re-trigger anything. If applying an event fails, the error is kept on the row and the event
 * stays unprocessed: the provider's retry (or an admin's replay) applies it again instead of being ignored.
 */
@Injectable()
export class WebhooksService {
  constructor(
    @InjectRepository(ProviderWebhookEvent) private readonly events: Repository<ProviderWebhookEvent>,
    private readonly paymentsService: PaymentsService,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProviderService,
  ) {}

  async receive(body: PalmPayWebhookBody): Promise<{ ok: true; deduplicated: boolean }> {
    if (!body.eventId || !body.eventType) throw new BadRequestException('eventId and eventType are required');

    const existing = await this.events.findOneBy({ providerEventRef: body.eventId });
    if (existing) {
      if (existing.processed) return { ok: true, deduplicated: true }; // already applied
      await this.apply(existing); // earlier attempt failed: try again now
      return { ok: true, deduplicated: false };
    }

    const event = await this.events.save(
      this.events.create({
        providerName: this.provider.providerName,
        providerEventRef: body.eventId,
        eventType: body.eventType,
        payload: body as Record<string, unknown>,
      }),
    );
    await this.apply(event);
    return { ok: true, deduplicated: false };
  }

  /** Applies a stored event, recording the outcome. Throws the original error so the caller sees it too. */
  async apply(event: ProviderWebhookEvent): Promise<void> {
    const body = event.payload as unknown as PalmPayWebhookBody;
    event.attempts = (event.attempts ?? 0) + 1;
    try {
      switch (body.eventType) {
        case 'payment.confirmed':
          if (!body.providerTransactionRef) throw new BadRequestException('providerTransactionRef required');
          await this.paymentsService.confirmProtected(body.providerTransactionRef, event.id);
          break;
        case 'payment.declined':
          if (!body.providerTransactionRef) throw new BadRequestException('providerTransactionRef required');
          await this.paymentsService.declinePayment(body.providerTransactionRef, event.id);
          break;
        case 'refund.executed':
          if (!body.paymentId) throw new BadRequestException('paymentId required');
          await this.paymentsService.confirmRefunded(body.paymentId, event.id);
          break;
        case 'payout.executed':
          // The settlement row was recorded when the instruction was sent (Model B).
          break;
        default:
          throw new BadRequestException(`Unknown event type: ${String(body.eventType)}`);
      }
    } catch (err) {
      event.lastError = err instanceof Error ? err.message : String(err);
      await this.events.save(event);
      throw err;
    }
    event.processed = true;
    event.processedAt = new Date();
    event.lastError = null;
    await this.events.save(event);
  }
}
