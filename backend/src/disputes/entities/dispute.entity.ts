import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Payment } from '../../payments/entities/payment.entity';
import { User } from '../../users/user.entity';

export interface PendingDecision {
  kind: 'BUYER' | 'SPLIT';
  releaseMinor?: string;
  refundMinor: string;
  sellerPayoutDestination?: Record<string, unknown>;
  notes?: string;
  proposedById: string;
  proposedAt: string;
}

export enum DisputeStatus {
  OPEN = 'OPEN',
  UNDER_REVIEW = 'UNDER_REVIEW',
  RESOLVED_SELLER = 'RESOLVED_SELLER', // -> RELEASABLE
  RESOLVED_BUYER = 'RESOLVED_BUYER', // -> REFUND_APPROVED
  RESOLVED_SPLIT = 'RESOLVED_SPLIT', // -> PARTIALLY_RESOLVED
}

@Entity('disputes')
export class Dispute {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Payment, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'paymentId' })
  payment: Payment;

  @Column()
  paymentId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'openedById' })
  openedBy: User;

  @Column()
  openedById: string;

  @Column()
  reason: string;

  @Column({ type: 'text', nullable: true })
  details?: string;

  /** When the seller should have answered by. The window length is provisional (DISPUTE_RESPONSE_HOURS, default 48). */
  @Column({ type: 'timestamptz', nullable: true })
  sellerResponseDueAt?: Date;

  @Column({ type: 'text', nullable: true })
  sellerResponse?: string;

  @Column({ type: 'timestamptz', nullable: true })
  sellerRespondedAt?: Date;

  @Column({ type: 'enum', enum: DisputeStatus, default: DisputeStatus.OPEN })
  status: DisputeStatus;

  /** For RESOLVED_SPLIT only: the minor-units amount released to the seller. */
  @Column({ type: 'bigint', nullable: true })
  splitReleaseMinor?: string;

  /** For RESOLVED_SPLIT only: the minor-units amount refunded to the buyer. */
  @Column({ type: 'bigint', nullable: true })
  splitRefundMinor?: string;

  /**
   * A refund decision above the second-approval limit waits here until a different admin approves it.
   * Nothing moves until then. Null when there is nothing waiting.
   */
  @Column({ type: 'jsonb', nullable: true })
  pendingDecision?: PendingDecision | null;

  @Column({ nullable: true })
  resolvedById?: string;

  @Column({ type: 'text', nullable: true })
  resolutionNotes?: string;

  @Column({ type: 'timestamptz', nullable: true })
  resolvedAt?: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
