import { PartialType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import { IsInt, IsString, Length, Max, Min, NotContains } from 'class-validator';
import { MAX_DATABASE_INTEGER } from '../common/id-params.dto';

function trimText({ value }: { value: unknown }): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateRoomDto {
  @Transform(trimText)
  @IsString()
  @Length(1, 120)
  @NotContains('\u0000', { message: '$property must not contain null characters.' })
  name!: string;

  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INTEGER)
  capacity!: number;

  @Transform(trimText)
  @IsString()
  @Length(1, 120)
  @NotContains('\u0000', { message: '$property must not contain null characters.' })
  location!: string;
}

export class UpdateRoomDto extends PartialType(CreateRoomDto, { skipNullProperties: false }) {}
