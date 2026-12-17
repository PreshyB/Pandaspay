import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export enum UserRole {
  BUYER = 'BUYER',
  SELLER = 'SELLER',
  ADMIN = 'ADMIN',
}

export enum SellerStatus {
  NONE = 'NONE',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export interface SellerApplication {
  businessName: string;
  socialLink?: string;
  note?: string;
  /** Identity step: only the type and last 4 digits are kept. The full number is never stored here. */
  idType?: string;
  idLast4?: string;
  submittedAt: string;
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column({ nullable: true })
  phone?: string;

  @Column()
  fullName: string;

  /** Seller's registered store location. Delivery zones are named from the state. */
  @Column({ type: 'varchar', nullable: true })
  storeState?: string;

  @Column({ type: 'varchar', nullable: true })
  storeCity?: string;

  @Column({ type: 'simple-array', default: UserRole.BUYER })
  roles: UserRole[];

  @Column({ nullable: true, select: false })
  passwordHash?: string;

  /** Wrong passwords in a row. After 5 the account is locked for 15 minutes. Never sent to clients. */
  @Column({ type: 'int', default: 0, select: false })
  failedLogins: number;

  @Column({ type: 'timestamptz', nullable: true, select: false })
  lockedUntil?: Date | null;

  /** Seller activation: NONE -> PENDING (applied) -> APPROVED or REJECTED (admin). SELLER role is added only on approval. */
  @Column({ type: 'varchar', default: SellerStatus.NONE })
  sellerStatus: SellerStatus;

  @Column({ type: 'jsonb', nullable: true })
  sellerApplication?: SellerApplication | null;

  @Column({ type: 'varchar', nullable: true })
  sellerReviewNote?: string | null;

  @Column({ type: 'timestamp', nullable: true })
  sellerReviewedAt?: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
