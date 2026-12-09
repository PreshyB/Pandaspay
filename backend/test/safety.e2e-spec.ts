import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request = require('supertest');
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { PaymentProtectionStatus as S } from '../src/common/enums/payment-protection-status.enum';
import { Payment } from '../src/payments/entities/payment.entity';
import { Settlement } from '../src/payments/entities/settlement.entity';
import { PaymentsService } from '../src/payments/payments.service';
import { Dispute } from '../src/disputes/entities/dispute.entity';
import { User, UserRole } from '../src/users/user.entity';

/**
 * Safety checks for the money paths: no payment may be both released and refunded,
 * two decisions at once cannot both win, permissions hold when enforced, and the books reconcile.
 * Needs the same Postgres as order-flow.e2e-spec.ts.
 */
describe('Money safety, permissions and reconciliation (e2e)', () => {
  let app: INestApplication;
  let ds: DataSource;
  let payments: PaymentsService;
  const api = () => request(app.getHttpServer());
  const stamp = () => `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

  beforeAll(async () => {
    process.env.DB_SYNCHRONIZE = 'true';
    // The older checks below use round amounts, so fees are off for them. The 'fees' block switches them on.
    process.env.PLATFORM_FEE_BUYER_BPS = '0';
    process.env.PLATFORM_FEE_SELLER_BPS = '0';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    ds = app.get(DataSource);
    payments = app.get(PaymentsService);
  });

  afterAll(async () => {
    delete process.env.AUTH_ENFORCED;
    delete process.env.ADMIN_EMAILS;
    delete process.env.PLATFORM_FEE_BUYER_BPS;
    delete process.env.PLATFORM_FEE_SELLER_BPS;
    await app.close();
  });

  async function newUser(label: string) {
    const r = await api().post('/users').send({ email: `${label}-${stamp()}@example.com`, fullName: label }).expect(201);
    return r.body as { id: string; email: string; roles: UserRole[] };
  }

  /** A paid (PROTECTED) order of 5,000 NGN between a fresh buyer and seller. */
  async function protectedPayment() {
    const buyer = await newUser('buyer');
    const seller = await newUser('seller');
    await ds.getRepository(User).update(seller.id, { roles: [UserRole.BUYER, UserRole.SELLER] });
    const product = await api().post('/products').send({ sellerId: seller.id, title: 'Item', priceMinor: '500000' }).expect(201);
    const created = await api()
      .post('/orders')
      .send({ buyerId: buyer.id, sellerId: seller.id, items: [{ productId: product.body.id, quantity: 1 }] })
      .expect(201);
    const paymentId: string = created.body.payment.id;
    await api()
      .post('/webhooks/palmpay')
      .send({ eventId: `evt-${paymentId}`, eventType: 'payment.confirmed', providerTransactionRef: created.body.payment.providerTransactionRef })
      .expect(201);
    return { buyer, seller, paymentId, orderId: created.body.order.id as string };
  }

  const status = async (paymentId: string) => (await ds.getRepository(Payment).findOneByOrFail({ id: paymentId })).protectionStatus;
  const settlements = (paymentId: string) => ds.getRepository(Settlement).find({ where: { paymentId } });

  it('a cancellation refund and the release step racing never end with both a refund and a release', async () => {
    for (let i = 0; i < 5; i++) {
      const { paymentId } = await protectedPayment();
      await Promise.allSettled([
        payments.approveRefundForCancellation(paymentId, 'BUYER', 'test'),
        payments.markReleasable(paymentId),
      ]);
      const final = await status(paymentId);
      const sent = await settlements(paymentId);
      if (final === S.REFUND_APPROVED) expect(sent.filter((s) => s.kind === 'REFUND')).toHaveLength(1);
      else {
        expect(final).toBe(S.RELEASABLE);
        expect(sent).toHaveLength(0); // no refund went out for a payment that is now releasable
      }
    }
  });

  it('two admins deciding the same dispute at once: exactly one decision is applied', async () => {
    const { buyer, paymentId } = await protectedPayment();
    const opened = await api().post('/disputes').send({ paymentId, openedById: buyer.id, reason: 'Not as described' }).expect(201);
    const id: string = opened.body.id;

    const [a, b] = await Promise.all([
      api().patch(`/disputes/${id}/resolve-buyer`).send({ resolvedById: 'admin-a', notes: 'refund them' }),
      api().patch(`/disputes/${id}/resolve-seller`).send({ resolvedById: 'admin-b', notes: 'pay the seller' }),
    ]);
    expect([a.status, b.status].filter((s) => s >= 200 && s < 300)).toHaveLength(1);

    const final = await status(paymentId);
    const sent = await settlements(paymentId);
    const dispute = await ds.getRepository(Dispute).findOneByOrFail({ id });
    if (final === S.REFUND_APPROVED) {
      expect(sent.filter((s) => s.kind === 'REFUND')).toHaveLength(1);
      expect(dispute.status).toBe('RESOLVED_BUYER');
    } else {
      expect(final).toBe(S.RELEASABLE);
      expect(sent).toHaveLength(0);
      expect(dispute.status).toBe('RESOLVED_SELLER');
    }
  });

  it('a split must be two positive amounts that add up to the payment', async () => {
    const { buyer, paymentId } = await protectedPayment();
    const opened = await api().post('/disputes').send({ paymentId, openedById: buyer.id, reason: 'Damaged' }).expect(201);
    const body = (release: string, refund: string) => ({ resolvedById: 'admin', releaseMinor: release, refundMinor: refund, sellerPayoutDestination: {} });

    await api().patch(`/disputes/${opened.body.id}/resolve-split`).send(body('-100', '500100')).expect(400);
    await api().patch(`/disputes/${opened.body.id}/resolve-split`).send(body('0', '500000')).expect(400);
    await api().patch(`/disputes/${opened.body.id}/resolve-split`).send(body('100000', '100000')).expect(400); // does not add up
    expect(await status(paymentId)).toBe(S.DISPUTED); // nothing moved
    await api().patch(`/disputes/${opened.body.id}/resolve-split`).send(body('200000', '300000')).expect(200);
    expect(await status(paymentId)).toBe(S.PARTIALLY_RESOLVED);
    expect(await settlements(paymentId)).toHaveLength(2);
  });

  it('the books reconcile after a release, a refund and a split', async () => {
    const released = await protectedPayment();
    await payments.markReleasable(released.paymentId);
    await payments.release(released.paymentId, { bankAccount: 'x' });

    const refunded = await protectedPayment();
    await payments.approveRefundForCancellation(refunded.paymentId, 'BUYER', 'test');

    const res = await api().get('/ledger/reconciliation').expect(200);
    const mine = (res.body.issues as Array<{ paymentId: string; problem: string }>).filter((i) =>
      [released.paymentId, refunded.paymentId].includes(i.paymentId),
    );
    expect(mine).toEqual([]);
  });

  it('payouts: eligible money is requested, approved by an admin, paid once, and not requestable again', async () => {
    const { seller, paymentId } = await protectedPayment();
    await payments.markReleasable(paymentId);

    const before = await api().get(`/payouts/seller/${seller.id}/summary`).expect(200);
    expect(before.body.eligibleMinor).toBe('500000');

    await api().post(`/payouts/seller/${seller.id}/request`).expect(400); // no bank account yet
    await api().put(`/payouts/seller/${seller.id}/account`).send({ bankName: 'Test Bank', accountName: 'Seller', accountNumber: '0123456789' }).expect(200);
    await api().put(`/payouts/seller/${seller.id}/account`).send({ bankName: 'Test Bank', accountName: 'Seller', accountNumber: '123' }).expect(400);

    const req = await api().post(`/payouts/seller/${seller.id}/request`).expect(201);
    await api().post(`/payouts/seller/${seller.id}/request`).expect(400); // already in an open request
    expect(await status(paymentId)).toBe(S.RELEASABLE); // nothing is sent before approval

    await api().patch(`/payouts/requests/${req.body.id}/approve`).expect(200);
    await api().patch(`/payouts/requests/${req.body.id}/approve`).expect(400); // decided once
    expect(await status(paymentId)).toBe(S.RELEASED);
    expect(await settlements(paymentId)).toHaveLength(1);

    const after = await api().get(`/payouts/seller/${seller.id}/summary`).expect(200);
    expect(after.body.paidOutMinor).toBe('500000');
    expect(after.body.eligibleMinor).toBe('0');
  });

  it('disputes carry a seller response deadline; only the seller answers, once, and the buyer sees it', async () => {
    const { buyer, seller, paymentId } = await protectedPayment();
    const opened = await api().post('/disputes').send({ paymentId, openedById: buyer.id, reason: 'Item not received' }).expect(201);
    expect(new Date(opened.body.sellerResponseDueAt).getTime()).toBeGreaterThan(Date.now() + 47 * 3_600_000);

    await api().post(`/disputes/${opened.body.id}/respond`).send({ userId: buyer.id, response: 'I am the buyer' }).expect(403);
    await api().post(`/disputes/${opened.body.id}/respond`).send({ userId: seller.id, response: 'ok' }).expect(400); // too short
    const answered = await api()
      .post(`/disputes/${opened.body.id}/respond`)
      .send({ userId: seller.id, response: 'Shipped on Monday, waybill attached to the order.' })
      .expect(201);
    expect(answered.body.status).toBe('UNDER_REVIEW');
    await api().post(`/disputes/${opened.body.id}/respond`).send({ userId: seller.id, response: 'Second answer attempt' }).expect(400);

    const seen = await api().get(`/disputes/by-payment/${paymentId}`).expect(200);
    expect(seen.body.sellerResponse).toContain('Shipped on Monday');
    // An admin can still decide an under-review dispute.
    await api().patch(`/disputes/${opened.body.id}/resolve-buyer`).send({ resolvedById: 'admin', notes: 'Refund the buyer' }).expect(200);
  });

  describe('fees: 1% on the buyer and 1% on the seller', () => {
    beforeAll(() => {
      process.env.PLATFORM_FEE_BUYER_BPS = '100';
      process.env.PLATFORM_FEE_SELLER_BPS = '100';
    });
    afterAll(() => {
      process.env.PLATFORM_FEE_BUYER_BPS = '0';
      process.env.PLATFORM_FEE_SELLER_BPS = '0';
    });

    it('publishes the fees and the window', async () => {
      const res = await api().get('/public-config').expect(200);
      expect(res.body).toEqual({ buyerFeeBps: 100, sellerFeeBps: 100, protectionWindowHours: 24 });
    });

    it('adds the buyer fee to the total, takes the seller fee from the payout, and the books still reconcile', async () => {
      const { seller, paymentId, orderId } = await protectedPayment(); // goods N5,000
      const order = (await api().get(`/orders/${orderId}`).expect(200)).body;
      expect(order.buyerFeeMinor).toBe('5000');
      expect(order.sellerFeeMinor).toBe('5000');
      expect(order.totalMinor).toBe('505000');
      const pay = await ds.getRepository(Payment).findOneByOrFail({ id: paymentId });
      expect(pay.amountMinor).toBe('505000');
      expect(pay.platformFeeMinor).toBe('10000');

      await payments.markReleasable(paymentId);
      const before = await api().get(`/payouts/seller/${seller.id}/summary`).expect(200);
      expect(before.body.eligibleMinor).toBe('495000'); // goods minus the seller's 1% only
      await payments.release(paymentId, { bankAccount: 'x' });
      const sent = await settlements(paymentId);
      expect(sent).toHaveLength(1);
      expect(sent[0].amountMinor).toBe('495000');

      const rec = await api().get('/ledger/reconciliation').expect(200);
      expect((rec.body.issues as Array<{ paymentId: string }>).filter((i) => i.paymentId === paymentId)).toEqual([]);
    });

    it('a full refund returns everything the buyer paid, fee included', async () => {
      const { paymentId } = await protectedPayment();
      await payments.approveRefundForCancellation(paymentId, 'BUYER', 'test');
      const sent = await settlements(paymentId);
      expect(sent).toHaveLength(1);
      expect(sent[0].amountMinor).toBe('505000');
    });

    it('a split keeps PayTight\'s fee in proportion to the part paid to the seller', async () => {
      const { buyer, paymentId } = await protectedPayment();
      const opened = await api().post('/disputes').send({ paymentId, openedById: buyer.id, reason: 'Damaged' }).expect(201);
      await api()
        .patch(`/disputes/${opened.body.id}/resolve-split`)
        .send({ resolvedById: 'admin', releaseMinor: '200000', refundMinor: '305000', sellerPayoutDestination: {} })
        .expect(200);
      const sent = await settlements(paymentId);
      const payout = sent.find((x) => x.kind === 'PAYOUT')!;
      const refund = sent.find((x) => x.kind === 'REFUND')!;
      expect(refund.amountMinor).toBe('305000');
      expect(payout.amountMinor).toBe('196040'); // 200,000 minus 10,000 x 200,000 / 505,000, rounded down
      const rec = await api().get('/ledger/reconciliation').expect(200);
      expect((rec.body.issues as Array<{ paymentId: string }>).filter((i) => i.paymentId === paymentId)).toEqual([]);
    });
  });

  describe('refunds use the buyer\'s saved refund account', () => {
    it('records where the refund went (masked), and falls back to the original method when none is saved', async () => {
      const withAccount = await protectedPayment();
      await api()
        .put(`/refund-account/${withAccount.buyer.id}`)
        .send({ bankName: 'GTBank', accountName: 'John Bello', accountNumber: '0123456789' })
        .expect(200);
      await payments.approveRefundForCancellation(withAccount.paymentId, 'BUYER', 'test');
      const sent = await settlements(withAccount.paymentId);
      expect(sent[0].destinationSnapshot).toMatchObject({ bankName: 'GTBank', accountName: 'John Bello', last4: '6789' });
      expect(JSON.stringify(sent[0].destinationSnapshot)).not.toContain('0123456789');

      const without = await protectedPayment();
      await payments.approveRefundForCancellation(without.paymentId, 'BUYER', 'test');
      const sent2 = await settlements(without.paymentId);
      expect(sent2[0].destinationSnapshot).toEqual({ toOriginalPaymentMethod: true });
    });
  });

  describe('admin: second approver, webhooks, audit and overview', () => {
    afterEach(() => {
      delete process.env.REFUND_SECOND_APPROVAL_MINOR;
    });

    it('a refund above the limit waits for a different admin; nothing moves until then', async () => {
      process.env.REFUND_SECOND_APPROVAL_MINOR = '100000'; // N1,000 for the test; the payment is N5,000
      const { buyer, paymentId } = await protectedPayment();
      const opened = await api().post('/disputes').send({ paymentId, openedById: buyer.id, reason: 'Not delivered' }).expect(201);
      const id: string = opened.body.id;

      const proposed = await api().patch(`/disputes/${id}/resolve-buyer`).send({ resolvedById: 'admin-a', notes: 'full refund' }).expect(200);
      expect(proposed.body.pendingDecision).toMatchObject({ kind: 'BUYER', proposedById: 'admin-a' });
      expect(await status(paymentId)).toBe(S.DISPUTED); // nothing moved
      expect(await settlements(paymentId)).toHaveLength(0);
      // A second proposal on the same dispute is refused while one is waiting.
      await api().patch(`/disputes/${id}/resolve-buyer`).send({ resolvedById: 'admin-c' }).expect(409);

      await api().patch(`/disputes/${id}/approve-refund`).send({ resolvedById: 'admin-a' }).expect(403); // cannot approve your own
      expect(await status(paymentId)).toBe(S.DISPUTED);
      await api().patch(`/disputes/${id}/approve-refund`).send({ resolvedById: 'admin-b' }).expect(200);
      expect(await status(paymentId)).toBe(S.REFUND_APPROVED);
      expect((await settlements(paymentId)).filter((x) => x.kind === 'REFUND')).toHaveLength(1);
      await api().patch(`/disputes/${id}/approve-refund`).send({ resolvedById: 'admin-b' }).expect(400); // nothing waiting any more

      const audit = await api().get('/admin/audit').query({ action: 'REFUND_SECOND_APPROVED' }).expect(200);
      expect((audit.body as Array<{ targetId: string; actorId: string }>).some((a) => a.targetId === id && a.actorId === 'admin-b')).toBe(true);
    });

    it('a parked split can be turned down, and a small refund still goes straight through', async () => {
      process.env.REFUND_SECOND_APPROVAL_MINOR = '100000';
      const { buyer, paymentId } = await protectedPayment();
      const opened = await api().post('/disputes').send({ paymentId, openedById: buyer.id, reason: 'Damaged' }).expect(201);
      const id: string = opened.body.id;
      const split = { resolvedById: 'admin-a', releaseMinor: '300000', refundMinor: '200000', sellerPayoutDestination: {} };
      const parked = await api().patch(`/disputes/${id}/resolve-split`).send(split).expect(200);
      expect(parked.body.pendingDecision).toMatchObject({ kind: 'SPLIT', refundMinor: '200000' });
      const rejected = await api().patch(`/disputes/${id}/reject-refund`).send({ resolvedById: 'admin-b', notes: 'too generous' }).expect(200);
      expect(rejected.body.pendingDecision).toBeNull();
      expect(await status(paymentId)).toBe(S.DISPUTED);

      // A refund at or under the limit does not need a second person.
      await api().patch(`/disputes/${id}/resolve-split`).send({ ...split, releaseMinor: '450000', refundMinor: '50000' }).expect(200);
      expect(await status(paymentId)).toBe(S.PARTIALLY_RESOLVED);
    });

    /** An order whose payment has not been confirmed yet (AWAITING_PAYMENT). */
    async function awaitingPayment() {
      const buyer = await newUser('buyer');
      const seller = await newUser('seller');
      await ds.getRepository(User).update(seller.id, { roles: [UserRole.BUYER, UserRole.SELLER] });
      const product = await api().post('/products').send({ sellerId: seller.id, title: 'Item', priceMinor: '500000' }).expect(201);
      const created = await api()
        .post('/orders')
        .send({ buyerId: buyer.id, sellerId: seller.id, items: [{ productId: product.body.id, quantity: 1 }] })
        .expect(201);
      return created.body.payment.id as string;
    }

    it('a webhook that failed is kept with its error, listed for admins, and applied when replayed', async () => {
      const paymentId = await awaitingPayment();
      const ref = `late-ref-${stamp()}`;
      const eventId = `evt-late-${stamp()}`;
      // The partner's confirmation arrives for a reference we do not know yet, so applying it fails.
      const bad = await api().post('/webhooks/palmpay').send({ eventId, eventType: 'payment.confirmed', providerTransactionRef: ref });
      expect(bad.status).toBeGreaterThanOrEqual(400);

      const failed = await api().get('/admin/webhooks').expect(200);
      const row = (failed.body as Array<{ id: string; providerEventRef: string; lastError?: string; attempts: number; processed: boolean }>).find(
        (e) => e.providerEventRef === eventId,
      );
      expect(row).toBeDefined();
      expect(row!.processed).toBe(false);
      expect(row!.lastError).toBeTruthy();
      expect(row!.attempts).toBe(1);

      // Once the reference exists, replaying applies the same stored event.
      await ds.getRepository(Payment).update(paymentId, { providerTransactionRef: ref });
      const replayed = await api().post(`/admin/webhooks/${row!.id}/replay`).expect(201);
      expect(replayed.body.processed).toBe(true);
      expect(await status(paymentId)).toBe(S.PROTECTED);
      // Replaying an applied event is a safe no-op, and there is still only one stored event.
      await api().post(`/admin/webhooks/${row!.id}/replay`).expect(201);
      const all = await api().get('/admin/webhooks').query({ view: 'all' }).expect(200);
      expect((all.body as Array<{ providerEventRef: string }>).filter((e) => e.providerEventRef === eventId)).toHaveLength(1);
    });

    it('a failed delivery that the provider retries is applied instead of being ignored', async () => {
      const paymentId = await awaitingPayment();
      const ref = `retry-ref-${stamp()}`;
      const body = { eventId: `evt-retry-${stamp()}`, eventType: 'payment.confirmed', providerTransactionRef: ref };
      expect((await api().post('/webhooks/palmpay').send(body)).status).toBeGreaterThanOrEqual(400);
      await ds.getRepository(Payment).update(paymentId, { providerTransactionRef: ref });
      await api().post('/webhooks/palmpay').send(body).expect(201); // the same event id, retried
      expect(await status(paymentId)).toBe(S.PROTECTED);
    });

    it('the overview reports money held, queues and a seven day trend', async () => {
      const res = await api().get('/admin/overview').expect(200);
      expect(res.body.week).toHaveLength(7);
      expect(res.body.queues).toEqual(
        expect.objectContaining({ openDisputes: expect.any(Number), awaitingSecondApprover: expect.any(Number), failedWebhooks: expect.any(Number) }),
      );
      expect(BigInt(res.body.totals.gmvMinor)).toBeGreaterThan(BigInt(0));
      expect(BigInt(res.body.totals.heldMinor)).toBeGreaterThanOrEqual(BigInt(0));
    });
  });

  describe('payment method', () => {
    it('records the payment method chosen at checkout and rejects unknown ones', async () => {
      const seller = await newUser('methodseller');
      await ds.getRepository(User).update(seller.id, { roles: [UserRole.BUYER, UserRole.SELLER] });
      const buyer = await newUser('methodbuyer');
      const product = await api().post('/products').send({ sellerId: seller.id, title: 'Pay me', priceMinor: '100000', stockQuantity: 5 }).expect(201);
      const order = { buyerId: buyer.id, sellerId: seller.id, items: [{ productId: product.body.id, quantity: 1 }] };
      const res = await api().post('/orders').send({ ...order, paymentMethod: 'MOBILE_MONEY' }).expect(201);
      expect(res.body.payment.paymentMethod).toBe('MOBILE_MONEY');
      await api().post('/orders').send({ ...order, paymentMethod: 'BITCOIN' }).expect(400);
    });
  });

  describe('product photos', () => {
    // A valid 1x1 PNG.
    const PNG = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    );

    async function sellerWithProduct() {
      const seller = await newUser('photog');
      await ds.getRepository(User).update(seller.id, { roles: [UserRole.BUYER, UserRole.SELLER] });
      const product = await api().post('/products').send({ sellerId: seller.id, title: 'Photographed', priceMinor: '100000' }).expect(201);
      return { seller, product: product.body as { id: string; slug: string } };
    }

    it('stores a photo, serves its exact bytes, lists it on the product, and removes it', async () => {
      const { product } = await sellerWithProduct();
      const up = await api().post(`/products/${product.id}/images`).attach('file', PNG, { filename: 'a.png', contentType: 'image/png' }).expect(201);

      const served = await api().get(`/products/images/${up.body.id}`).buffer(true).parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
      expect(served.status).toBe(200);
      expect(served.headers['content-type']).toContain('image/png');
      expect(Buffer.compare(served.body as Buffer, PNG)).toBe(0);

      const listed = await api().get(`/products/${product.slug}`).expect(200);
      expect(listed.body.images.map((i: { id: string }) => i.id)).toEqual([up.body.id]);
      expect(JSON.stringify(listed.body)).not.toContain('"data"'); // the bytes never travel with the product

      await api().delete(`/products/${product.id}/images/${up.body.id}`).expect(200);
      await api().get(`/products/images/${up.body.id}`).expect(404);
    });

    it('features only in-stock products that have a photo', async () => {
      const seller = await newUser('showcase');
      await ds.getRepository(User).update(seller.id, { roles: [UserRole.BUYER, UserRole.SELLER] });
      const make = async (title: string, stockQuantity: number, withPhoto: boolean) => {
        const p = await api().post('/products').send({ sellerId: seller.id, title, priceMinor: '250000', stockQuantity }).expect(201);
        if (withPhoto) await api().post(`/products/${p.body.id}/images`).attach('file', PNG, { filename: 'a.png', contentType: 'image/png' }).expect(201);
        return p.body as { id: string; slug: string };
      };
      const good = await make('Featured shoe', 3, true);
      await make('No photo', 3, false);
      await make('Sold out', 0, true);

      const res = await api().get('/products/featured?limit=20').expect(200);
      const slugs = (res.body as { slug: string; images: { id: string }[] }[]).map((p) => p.slug);
      expect(slugs).toContain(good.slug);
      const titles = (res.body as { title: string }[]).map((p) => p.title);
      expect(titles).not.toContain('No photo');
      expect(titles).not.toContain('Sold out');
      expect((res.body as { images: unknown[] }[]).every((p) => p.images.length > 0)).toBe(true);
      expect(JSON.stringify(res.body)).not.toContain('"data"');
    });

    it('refuses files that are not real photos, whatever they are called', async () => {
      const { product } = await sellerWithProduct();
      await api().post(`/products/${product.id}/images`).attach('file', Buffer.from('<svg onload=alert(1)></svg>'), { filename: 'a.png', contentType: 'image/png' }).expect(400);
      await api().post(`/products/${product.id}/images`).attach('file', Buffer.from('not an image at all'), { filename: 'b.jpg', contentType: 'image/jpeg' }).expect(400);
      await api().post(`/products/${product.id}/images`).expect(400); // no file
    });

    it('limits size and number of photos, and the cover can be changed', async () => {
      const { product } = await sellerWithProduct();
      const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024 + 10)]);
      await api().post(`/products/${product.id}/images`).attach('file', big, { filename: 'big.png', contentType: 'image/png' }).expect(413);

      const ids: string[] = [];
      for (let i = 0; i < 8; i++) {
        const r = await api().post(`/products/${product.id}/images`).attach('file', PNG, { filename: `${i}.png`, contentType: 'image/png' }).expect(201);
        ids.push(r.body.id);
      }
      await api().post(`/products/${product.id}/images`).attach('file', PNG, { filename: '9.png', contentType: 'image/png' }).expect(400);

      await api().patch(`/products/${product.id}/images/${ids[5]}/cover`).expect(200);
      const after = await api().get(`/products/${product.slug}`).expect(200);
      const sorted = [...after.body.images].sort((a: { position: number }, b: { position: number }) => a.position - b.position);
      expect(sorted[0].id).toBe(ids[5]);
    });
  });

  describe('input validation', () => {
    it('refuses malformed requests before they reach any logic', async () => {
      await api().post('/users').send({ email: 'not-an-email', fullName: 'X' }).expect(400);
      await api().post('/users').send({ email: `ok-${stamp()}@example.com`, fullName: '' }).expect(400);
      await api().post('/auth/request-code').send({ email: 'nope' }).expect(400);
      await api().post('/auth/verify').send({ email: 'a@example.com', code: '12' }).expect(400);
      await api().post('/disputes').send({ paymentId: 'not-a-uuid', reason: 'x' }).expect(400);
    });

    it('rejects bad quantities, prices and over-long text', async () => {
      const buyer = await newUser('buyer');
      const seller = await newUser('seller');
      await ds.getRepository(User).update(seller.id, { roles: [UserRole.BUYER, UserRole.SELLER] });
      await api().post('/products').send({ sellerId: seller.id, title: 'Free item', priceMinor: '0' }).expect(400);
      await api().post('/products').send({ sellerId: seller.id, title: 'Neg', priceMinor: '-5' }).expect(400);
      await api().post('/products').send({ sellerId: seller.id, title: 'x'.repeat(201), priceMinor: '100' }).expect(400);
      const product = await api().post('/products').send({ sellerId: seller.id, title: 'Fine', priceMinor: '100' }).expect(201);
      for (const quantity of [0, -1, 1.5, '2', 100000]) {
        await api()
          .post('/orders')
          .send({ buyerId: buyer.id, sellerId: seller.id, items: [{ productId: product.body.id, quantity }] })
          .expect(400);
      }
    });

    it('ignores fields it does not know about, including roles on sign-up', async () => {
      const r = await api()
        .post('/users')
        .send({ email: `x-${stamp()}@example.com`, fullName: 'Extra', roles: ['ADMIN'], sellerStatus: 'APPROVED', isAdmin: true })
        .expect(201);
      expect(r.body.roles).toEqual(['BUYER']);
      expect(r.body.sellerStatus).toBe('NONE');
    });

    it('never returns a password hash', async () => {
      const u = await newUser('safe');
      const res = await api().get(`/users/${u.id}`).expect(200);
      expect(Object.keys(res.body)).not.toContain('passwordHash');
    });
  });

  it('records sensitive changes in the audit log', async () => {
    const { seller } = await protectedPayment();
    await api().put(`/payouts/seller/${seller.id}/account`).send({ bankName: 'Test Bank', accountName: 'Seller', accountNumber: '0123456789' }).expect(200);
    await api().put(`/payouts/seller/${seller.id}/account`).send({ bankName: 'Other Bank', accountName: 'Seller', accountNumber: '9876543210' }).expect(200);
    const rows: Array<{ action: string; details: { last4: string } }> = await ds.query(
      `SELECT action, details FROM audit_logs WHERE "targetId" = $1 ORDER BY "createdAt"`,
      [seller.id],
    );
    expect(rows.map((r) => r.action)).toEqual(['PAYOUT_ACCOUNT_SET', 'PAYOUT_ACCOUNT_CHANGED']);
    expect(JSON.stringify(rows)).not.toContain('0123456789'); // the full number is never written to the log
  });

  describe('when sign-in is enforced', () => {
    beforeAll(() => {
      process.env.AUTH_ENFORCED = 'true';
    });
    afterAll(() => {
      process.env.AUTH_ENFORCED = 'false';
    });

    async function login(email: string): Promise<string> {
      const r = await api().post('/auth/request-code').send({ email }).expect(201);
      expect(r.body.devCode).toMatch(/^\d{6}$/);
      const v = await api().post('/auth/verify').send({ email, code: r.body.devCode }).expect(201);
      return v.body.token as string;
    }

    it('lets a person save their own refund account, masks it, and keeps others out', async () => {
      const me = await newUser('refundee');
      const other = await newUser('nosy');
      const myToken = await login(me.email);
      const otherToken = await login(other.email);
      const body = { bankName: 'Test Bank', accountName: 'Refund Person', accountNumber: '0123456789' };

      await api().put(`/refund-account/${me.id}`).set('Authorization', `Bearer ${otherToken}`).send(body).expect(403);
      const saved = await api().put(`/refund-account/${me.id}`).set('Authorization', `Bearer ${myToken}`).send(body).expect(200);
      expect(saved.body.accountNumberMasked).toBe('••••6789');
      expect(JSON.stringify(saved.body)).not.toContain('0123456789');
      expect(saved.body.nameVerified).toBe(false);

      await api().get(`/refund-account/${me.id}`).set('Authorization', `Bearer ${otherToken}`).expect(403);
      const got = await api().get(`/refund-account/${me.id}`).set('Authorization', `Bearer ${myToken}`).expect(200);
      expect(got.body.bankName).toBe('Test Bank');
      await api().put(`/refund-account/${me.id}`).set('Authorization', `Bearer ${myToken}`).send({ ...body, accountNumber: '123' }).expect(400);
    });

    it('stores only the ID type and last 4 digits on a seller application', async () => {
      const applicant = await newUser('kyc');
      const token = await login(applicant.email);
      await api()
        .post('/sellers/apply')
        .set('Authorization', `Bearer ${token}`)
        .send({ businessName: 'KYC Store', storeState: 'Lagos', idType: 'NIN', idLast4: '1234' })
        .expect(201);
      const row = await ds.getRepository(User).findOneByOrFail({ id: applicant.id });
      expect(row.sellerApplication?.idType).toBe('NIN');
      expect(row.sellerApplication?.idLast4).toBe('1234');

      const bad = await newUser('kycbad');
      const badToken = await login(bad.email);
      await api().post('/sellers/apply').set('Authorization', `Bearer ${badToken}`).send({ businessName: 'Bad Store', storeState: 'Lagos', idType: 'NIN', idLast4: '12345678' }).expect(400);
    });

    describe('email and password sign-in, and sessions', () => {
      const GOOD = 'correct horse 9';

      /** A new account with a password, set the way a real person does it: an emailed code proves the email. */
      async function accountWithPassword(label: string) {
        const u = await newUser(label);
        const code = (await api().post('/auth/request-code').send({ email: u.email }).expect(201)).body.devCode as string;
        const set = await api().post('/auth/set-password').send({ email: u.email, code, password: GOOD }).expect(201);
        return { ...u, token: set.body.token as string };
      }
      const asUser = (t: string) => ({ Authorization: `Bearer ${t}` });

      it('a new account has no password until the emailed code sets one; then password sign-in works', async () => {
        const u = await newUser('pwnew');
        await api().post('/auth/login').send({ email: u.email, password: GOOD }).expect(401); // nothing set yet
        const code = (await api().post('/auth/request-code').send({ email: u.email }).expect(201)).body.devCode as string;
        const set = await api().post('/auth/set-password').send({ email: u.email, code, password: GOOD }).expect(201);
        expect(JSON.stringify(set.body)).not.toMatch(/passwordHash|scrypt/);
        const me = await api().get('/auth/me').set(asUser(set.body.token)).expect(200);
        expect(me.body.hasPassword).toBe(true);
        expect(JSON.stringify(me.body)).not.toMatch(/passwordHash|scrypt|failedLogins/);

        await api().post('/auth/login').send({ email: u.email, password: 'wrong password 1' }).expect(401);
        const ok = await api().post('/auth/login').send({ email: u.email, password: GOOD }).expect(201);
        expect(ok.body.user.email).toBe(u.email);
        expect(JSON.stringify(ok.body)).not.toMatch(/passwordHash|scrypt/);
        await api().post('/auth/login').send({ email: 'nobody@example.com', password: GOOD }).expect(401); // same answer for an unknown email
        // The emailed-code sign-in still works for the same account.
        await login(u.email);
      });

      it('refuses weak passwords and a code that is wrong', async () => {
        const u = await newUser('pwweak');
        const code = (await api().post('/auth/request-code').send({ email: u.email }).expect(201)).body.devCode as string;
        for (const bad of ['short', 'password', '11111111', u.email.split('@')[0] + '123']) {
          await api().post('/auth/set-password').send({ email: u.email, code, password: bad }).expect(400);
        }
        await api().post('/auth/set-password').send({ email: u.email, code: '000000', password: GOOD }).expect(401);
        // The right code still works afterwards: weak-password attempts do not use it up.
        await api().post('/auth/set-password').send({ email: u.email, code, password: GOOD }).expect(201);
      });

      it('locks the account after five wrong passwords, even for the right one', async () => {
        const u = await accountWithPassword('pwlock');
        for (let i = 0; i < 5; i++) await api().post('/auth/login').send({ email: u.email, password: 'nope nope 1' }).expect(401);
        await api().post('/auth/login').send({ email: u.email, password: GOOD }).expect(429);
        // A reset by emailed code is still the way back in.
        const code = (await api().post('/auth/request-code').send({ email: u.email }).expect(201)).body.devCode as string;
        await api().post('/auth/set-password').send({ email: u.email, code, password: 'a new passphrase 7' }).expect(201);
        await api().post('/auth/login').send({ email: u.email, password: 'a new passphrase 7' }).expect(201);
      });

      it('lists your sign-ins, lets you end one, and signing out stops the token', async () => {
        const u = await accountWithPassword('pwsess');
        const second = (await api().post('/auth/login').send({ email: u.email, password: GOOD }).expect(201)).body.token as string;
        const list = await api().get('/auth/sessions').set(asUser(u.token)).expect(200);
        expect(list.body.length).toBeGreaterThanOrEqual(2);
        expect(list.body.filter((s: { current: boolean }) => s.current)).toHaveLength(1);

        const other = list.body.find((s: { current: boolean }) => !s.current);
        await api().post(`/auth/sessions/${other.id}/revoke`).set(asUser(u.token)).expect(201);
        await api().get('/auth/me').set(asUser(second)).expect(401); // the ended session no longer works
        await api().get('/auth/me').set(asUser(u.token)).expect(200);

        await api().post('/auth/logout').set(asUser(u.token)).expect(201);
        await api().get('/auth/me').set(asUser(u.token)).expect(401);
      });

      it('nobody can end someone else\'s session', async () => {
        const a = await accountWithPassword('pwa');
        const b = await accountWithPassword('pwb');
        const aList = await api().get('/auth/sessions').set(asUser(a.token)).expect(200);
        await api().post(`/auth/sessions/${aList.body[0].id}/revoke`).set(asUser(b.token)).expect(404);
        await api().get('/auth/me').set(asUser(a.token)).expect(200);
      });

      it('changing the password ends every other sign-in but keeps this one', async () => {
        const u = await accountWithPassword('pwchange');
        const other = (await api().post('/auth/login').send({ email: u.email, password: GOOD }).expect(201)).body.token as string;
        await api().post('/auth/change-password').set(asUser(u.token)).send({ currentPassword: 'not it at all 1', newPassword: 'another passphrase 3' }).expect(401);
        await api().post('/auth/change-password').set(asUser(u.token)).send({ currentPassword: GOOD, newPassword: 'short' }).expect(400);
        await api().post('/auth/change-password').set(asUser(u.token)).send({ currentPassword: GOOD, newPassword: 'another passphrase 3' }).expect(201);
        await api().get('/auth/me').set(asUser(other)).expect(401);
        await api().get('/auth/me').set(asUser(u.token)).expect(200);
        await api().post('/auth/login').send({ email: u.email, password: GOOD }).expect(401); // the old password is gone
        await api().post('/auth/login').send({ email: u.email, password: 'another passphrase 3' }).expect(201);
      });

      it('admins can see who is signed in and end a session; others cannot', async () => {
        const admin = await newUser('sessboss');
        process.env.ADMIN_EMAILS = admin.email;
        const adminToken = await login(admin.email);
        const victim = await accountWithPassword('sessvictim');

        await api().get('/admin/sessions').set(asUser(victim.token)).expect(403);
        const all = await api().get('/admin/sessions').set(asUser(adminToken)).expect(200);
        const mine = (all.body as Array<{ id: string; userId: string; email: string }>).filter((s) => s.userId === victim.id);
        expect(mine.length).toBeGreaterThan(0);
        expect(mine[0].email).toBe(victim.email);

        const admins = await api().get('/admin/sessions').query({ admins: 'true' }).set(asUser(adminToken)).expect(200);
        expect((admins.body as Array<{ userId: string }>).some((s) => s.userId === admin.id)).toBe(true);
        expect((admins.body as Array<{ userId: string }>).some((s) => s.userId === victim.id)).toBe(false);

        await api().post(`/admin/sessions/${mine[0].id}/revoke`).set(asUser(adminToken)).expect(201);
        await api().get('/auth/me').set(asUser(victim.token)).expect(401);

        const again = (await api().post('/auth/login').send({ email: victim.email, password: GOOD }).expect(201)).body.token as string;
        await api().post(`/admin/users/${victim.id}/revoke-sessions`).set(asUser(victim.token)).expect(401); // that old token is already dead
        await api().post(`/admin/users/${victim.id}/revoke-sessions`).set(asUser(adminToken)).expect(201);
        await api().get('/auth/me').set(asUser(again)).expect(401);
      });
    });

    it('rejects requests with no token or a bad token', async () => {
      await api().get('/orders?buyerId=someone').expect(401);
      await api().get('/orders?buyerId=someone').set('Authorization', 'Bearer not.a.token').expect(401);
    });

    it('registration ignores any roles in the request, and a wrong code does not sign in', async () => {
      const email = `sneaky-${stamp()}@example.com`;
      const r = await api().post('/users').send({ email, fullName: 'Sneaky', roles: ['ADMIN', 'SELLER'] }).expect(201);
      expect(r.body.roles).toEqual(['BUYER']);
      await api().post('/auth/request-code').send({ email }).expect(201);
      await api().post('/auth/verify').send({ email, code: '000000' }).expect(401);
    });

    it('keeps one person away from another person\'s orders, and sellers-only and admin-only actions', async () => {
      const a = await newUser('alice');
      const b = await newUser('bob');
      const tokenA = await login(a.email);

      await api().get(`/orders?buyerId=${a.id}`).set('Authorization', `Bearer ${tokenA}`).expect(200);
      await api().get(`/orders?buyerId=${b.id}`).set('Authorization', `Bearer ${tokenA}`).expect(403);
      await api()
        .post('/products')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ sellerId: a.id, title: 'x', priceMinor: '100' })
        .expect(403); // not an approved seller
      await api().get('/disputes').set('Authorization', `Bearer ${tokenA}`).expect(403);
      await api().get('/sellers/applications').set('Authorization', `Bearer ${tokenA}`).expect(403);
      await api().get(`/users/${b.id}`).set('Authorization', `Bearer ${tokenA}`).expect(200).expect((res: { body: Record<string, unknown> }) => {
        expect(res.body.email).toBeUndefined(); // other people's accounts show a name only
      });
    });

    it('only the owner can add or remove photos on a product', async () => {
      const owner = await newUser('owner');
      const other = await newUser('other');
      await ds.getRepository(User).update(owner.id, { roles: [UserRole.BUYER, UserRole.SELLER] });
      await ds.getRepository(User).update(other.id, { roles: [UserRole.BUYER, UserRole.SELLER] });
      const ownerToken = await login(owner.email);
      const otherToken = await login(other.email);
      const product = await api()
        .post('/products')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ sellerId: owner.id, title: 'Mine', priceMinor: '100' })
        .expect(201);
      const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
      await api().post(`/products/${product.body.id}/images`).attach('file', PNG, { filename: 'a.png', contentType: 'image/png' }).expect(401);
      await api().post(`/products/${product.body.id}/images`).set('Authorization', `Bearer ${otherToken}`).attach('file', PNG, { filename: 'a.png', contentType: 'image/png' }).expect(403);
      await api().post(`/products/${product.body.id}/images`).set('Authorization', `Bearer ${ownerToken}`).attach('file', PNG, { filename: 'a.png', contentType: 'image/png' }).expect(201);
    });

    it('a seller does not see who the buyer is until they accept the order', async () => {
      const buyer = await newUser('shopper');
      const seller = await newUser('vendor');
      await ds.getRepository(User).update(seller.id, { roles: [UserRole.BUYER, UserRole.SELLER] });
      const buyerToken = await login(buyer.email);
      const sellerToken = await login(seller.email);
      const product = await api()
        .post('/products')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({ sellerId: seller.id, title: 'Thing', priceMinor: '100000' })
        .expect(201);
      const created = await api()
        .post('/orders')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          buyerId: buyer.id,
          sellerId: seller.id,
          items: [{ productId: product.body.id, quantity: 1 }],
          deliveryAddress: { recipientName: 'Ada Obi', phone: '08012345678', street: '14 Faulks Road', city: 'Aba', state: 'Abia' },
        })
        .expect(201);
      const orderId = created.body.order.id;
      await api()
        .post('/webhooks/palmpay')
        .send({ eventId: `evt-${orderId}`, eventType: 'payment.confirmed', providerTransactionRef: created.body.payment.providerTransactionRef })
        .expect(201);

      const before = await api().get(`/orders/${orderId}`).set('Authorization', `Bearer ${sellerToken}`).expect(200);
      expect(before.body.deliveryAddress).toEqual({ state: 'Abia', city: 'Aba' });
      const list = await api().get(`/orders?sellerId=${seller.id}`).set('Authorization', `Bearer ${sellerToken}`).expect(200);
      expect(JSON.stringify(list.body)).not.toContain('08012345678');
      const asBuyer = await api().get(`/orders/${orderId}`).set('Authorization', `Bearer ${buyerToken}`).expect(200);
      expect(asBuyer.body.deliveryAddress.phone).toBe('08012345678'); // the buyer still sees their own details

      await api().patch(`/orders/${orderId}/accept`).set('Authorization', `Bearer ${sellerToken}`).expect(200);
      const after = await api().get(`/orders/${orderId}`).set('Authorization', `Bearer ${sellerToken}`).expect(200);
      expect(after.body.deliveryAddress.phone).toBe('08012345678');
    });

    it('seller applications: apply, admin approves, seller tools unlock', async () => {
      const seller = await newUser('shopper');
      const admin = await newUser('boss');
      process.env.ADMIN_EMAILS = admin.email;
      const sellerToken = await login(seller.email);
      const adminToken = await login(admin.email);

      await api()
        .post('/sellers/apply')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({ businessName: 'Shop', storeState: 'Lagos' })
        .expect(201);
      await api().patch(`/sellers/${seller.id}/approve`).set('Authorization', `Bearer ${sellerToken}`).expect(403);
      await api().patch(`/sellers/${seller.id}/approve`).set('Authorization', `Bearer ${adminToken}`).expect(200);
      await api()
        .post('/products')
        .set('Authorization', `Bearer ${sellerToken}`)
        .send({ sellerId: seller.id, title: 'Now allowed', priceMinor: '100' })
        .expect(201);
    });
  });
});
