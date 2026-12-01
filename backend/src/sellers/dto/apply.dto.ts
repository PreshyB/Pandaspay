import { IsIn, IsOptional, IsString, IsUUID, Length, Matches, MaxLength } from 'class-validator';

export const ID_TYPES = ['NIN', 'BVN', 'DRIVERS_LICENCE', 'INTERNATIONAL_PASSPORT', 'VOTERS_CARD'];

export class ApplyToSellDto {
  /** Only used while sign-in is not enforced and no token is sent. */
  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsString()
  @Length(2, 100)
  businessName: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  socialLink?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @IsString()
  @Length(2, 60)
  storeState: string;

  /** Identity step. Optional for older clients; the apps ask for it. */
  @IsOptional()
  @IsIn(ID_TYPES)
  idType?: string;

  @IsOptional()
  @Matches(/^\d{4}$/, { message: 'Enter the last 4 digits of the ID.' })
  idLast4?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  storeCity?: string;
}
