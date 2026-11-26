import { Buffer } from 'node:buffer';
import { toUSVString } from 'node:util';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  MaxLength,
  Validate,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint()
class PasswordConstraint implements ValidatorConstraintInterface {
  validate(password: unknown): boolean {
    if (typeof password !== 'string' || toUSVString(password) !== password) return false;

    const byteLength = Buffer.byteLength(password, 'utf8');
    return byteLength >= 8 && byteLength <= 72;
  }

  defaultMessage(): string {
    return 'Password must be valid Unicode and contain between 8 and 72 UTF-8 bytes.';
  }
}

export class CredentialsDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @Validate(PasswordConstraint)
  password!: string;
}
