import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RequestCodeDto {
  @IsEmail()
  @MaxLength(254)
  email: string;
}

export class VerifyCodeDto {
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'The code is 6 digits.' })
  code: string;
}

export class PasswordLoginDto {
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password: string;
}

/** Sets (or resets) the password. The emailed code proves the email is theirs. */
export class SetPasswordDto {
  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'The code is 6 digits.' })
  code: string;

  @IsString()
  @MaxLength(128)
  password: string;
}

export class ChangePasswordDto {
  @IsString()
  @MaxLength(128)
  currentPassword: string;

  @IsString()
  @MaxLength(128)
  newPassword: string;
}
