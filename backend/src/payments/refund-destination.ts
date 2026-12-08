import { EntityManager } from 'typeorm';
import { Order } from '../orders/entities/order.entity';
import { RefundAccount } from '../payouts/payout.entities';

export interface RefundDestination {
  bankName: string;
  accountName: string;
  accountNumber: string;
  /** False until a bank lookup confirms the account name (not connected yet). */
  nameVerified: boolean;
}

/**
 * Where a refund should go: the buyer's saved refund account. If the buyer never saved one this returns
 * undefined and the refund goes back to the method they paid with, so no refund is ever blocked by it.
 */
export async function refundDestinationFor(manager: EntityManager, orderId: string): Promise<RefundDestination | undefined> {
  const order = await manager.getRepository(Order).findOneBy({ id: orderId });
  if (!order) return undefined;
  const account = await manager.getRepository(RefundAccount).findOneBy({ userId: order.buyerId });
  if (!account) return undefined;
  return { bankName: account.bankName, accountName: account.accountName, accountNumber: account.accountNumber, nameVerified: account.nameVerified };
}

/** What we keep on the settlement record: enough to trace the refund, never the full account number. */
export const destinationSnapshot = (d?: RefundDestination) =>
  d ? { bankName: d.bankName, accountName: d.accountName, last4: d.accountNumber.slice(-4), nameVerified: d.nameVerified } : { toOriginalPaymentMethod: true };
