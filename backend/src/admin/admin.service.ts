import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere } from 'typeorm';
import { AuditLog } from '../audit/audit-log.entity';
import { Dispute, DisputeStatus } from '../disputes/entities/dispute.entity';
import { PayoutRequest, PayoutRequestStatus } from '../payouts/payout.entities';
import { SellerStatus, User } from '../users/user.entity';
import { ProviderWebhookEvent } from '../webhooks/entities/provider-webhook-event.entity';
import { WebhooksService } from '../webhooks/webhooks.service';

@Injectable()
export class AdminService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly webhooks: WebhooksService,
  ) {}

  /** One page of numbers for the admin home: money held, activity, and everything waiting for a person. */
  async overview() {
    const byStatus: Array<{ status: string; count: number; total: string; fees: string }> = await this.ds.query(
      `SELECT "protectionStatus"::text AS status, COUNT(*)::int AS count,
              COALESCE(SUM("amountMinor"),0)::text AS total, COALESCE(SUM("platformFeeMinor"),0)::text AS fees
       FROM payments GROUP BY 1`,
    );
    const sum = (statuses: string[], key: 'total' | 'fees') =>
      byStatus.filter((r) => statuses.includes(r.status)).reduce((n, r) => n + BigInt(r[key]), BigInt(0));
    const count = (statuses: string[]) => byStatus.filter((r) => statuses.includes(r.status)).reduce((n, r) => n + r.count, 0);

    const paidStatuses = ['PROTECTED', 'DISPUTED', 'RELEASABLE', 'RELEASED', 'REFUND_APPROVED', 'REFUNDED', 'PARTIALLY_RESOLVED'];
    const heldStatuses = ['PROTECTED', 'DISPUTED', 'RELEASABLE'];

    const daily: Array<{ day: string; count: number; total: string }> = await this.ds.query(
      `SELECT to_char(date_trunc('day', "protectedAt"), 'YYYY-MM-DD') AS day, COUNT(*)::int AS count,
              COALESCE(SUM("amountMinor"),0)::text AS total
       FROM payments WHERE "protectedAt" >= now() - interval '7 days' GROUP BY 1 ORDER BY 1`,
    );
    const week = [];
    for (let i = 6; i >= 0; i--) {
      const day = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
      const row = daily.find((d) => d.day === day);
      week.push({ day, count: row?.count ?? 0, totalMinor: row?.total ?? '0' });
    }

    const open = [DisputeStatus.OPEN, DisputeStatus.UNDER_REVIEW];
    const disputes = this.ds.getRepository(Dispute);
    const openDisputes = await disputes
      .createQueryBuilder('d')
      .where('d.status IN (:...open)', { open })
      .getCount();
    const awaitingSecondApprover = await disputes
      .createQueryBuilder('d')
      .where('d.status IN (:...open)', { open })
      .andWhere('d."pendingDecision" IS NOT NULL')
      .getCount();
    const recentDisputes = await disputes.find({ order: { createdAt: 'DESC' }, take: 5 });

    const payoutRows: Array<{ count: number; total: string }> = await this.ds.query(
      `SELECT COUNT(*)::int AS count, COALESCE(SUM("amountMinor"),0)::text AS total FROM payout_requests WHERE status = $1`,
      [PayoutRequestStatus.REQUESTED],
    );

    return {
      currency: 'NGN',
      totals: {
        users: await this.ds.getRepository(User).count(),
        paidPayments: count(paidStatuses),
        gmvMinor: sum(paidStatuses, 'total').toString(),
        heldMinor: sum(heldStatuses, 'total').toString(),
        refundedMinor: sum(['REFUND_APPROVED', 'REFUNDED'], 'total').toString(),
        // Fees PayTight has earned: both fees on payments already paid out to the seller.
        feesEarnedMinor: sum(['RELEASED'], 'fees').toString(),
      },
      byStatus: byStatus.map((r) => ({ status: r.status, count: r.count, totalMinor: r.total })),
      week,
      queues: {
        openDisputes,
        awaitingSecondApprover,
        sellerApplications: await this.ds.getRepository(User).count({ where: { sellerStatus: SellerStatus.PENDING } }),
        payoutRequests: payoutRows[0]?.count ?? 0,
        payoutRequestsMinor: payoutRows[0]?.total ?? '0',
        failedWebhooks: await this.ds.getRepository(ProviderWebhookEvent).count({ where: { processed: false } }),
      },
      recentDisputes: recentDisputes.map((d) => ({ id: d.id, reason: d.reason, status: d.status, createdAt: d.createdAt })),
    };
  }

  /** Webhook deliveries. `failed` is the useful view: events that arrived but could not be applied. */
  listWebhooks(view: 'failed' | 'all') {
    const where: FindOptionsWhere<ProviderWebhookEvent> = view === 'failed' ? { processed: false } : {};
    return this.ds.getRepository(ProviderWebhookEvent).find({ where, order: { receivedAt: 'DESC' }, take: 200 });
  }

  async replayWebhook(id: string) {
    const event = await this.ds.getRepository(ProviderWebhookEvent).findOneBy({ id });
    if (!event) throw new NotFoundException('Webhook event not found.');
    if (event.processed) return event; // nothing to do, and replaying an applied event must never re-apply it
    await this.webhooks.apply(event);
    return this.ds.getRepository(ProviderWebhookEvent).findOneByOrFail({ id });
  }

  /** The record of sensitive admin and account actions, newest first, filterable by action or actor. */
  listAudit(filter: { action?: string; actorId?: string; limit?: number }) {
    const where: FindOptionsWhere<AuditLog> = {};
    if (filter.action) where.action = filter.action;
    if (filter.actorId) where.actorId = filter.actorId;
    return this.ds.getRepository(AuditLog).find({ where, order: { createdAt: 'DESC' }, take: Math.min(Math.max(filter.limit ?? 100, 1), 500) });
  }
}
