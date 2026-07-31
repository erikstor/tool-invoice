import { plainToInstance, Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsDefined,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
  validate
} from "class-validator";
import { ValidationException } from "../domain/errors.js";

const DATA_IMAGE_PATTERN = /^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const MAX_SIGNATURE_LENGTH = 2_000_000;

export class ConnectDto {
  @IsString()
  @MinLength(20)
  @MaxLength(300)
  public pat!: string;
}

export class ProfileDto {
  @IsString()
  @Length(2, 120)
  public fullName!: string;

  @IsString()
  @MaxLength(120)
  public role!: string;

  @IsString()
  @Length(2, 40)
  public idLabel!: string;

  @IsString()
  @Length(2, 80)
  public idNumber!: string;

  @IsString()
  @MaxLength(50)
  public phone!: string;

  @IsString()
  @MaxLength(2000)
  public paymentDetails!: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_SIGNATURE_LENGTH)
  @Matches(DATA_IMAGE_PATTERN)
  public signatureDataUrl?: string;

  @IsString()
  @Length(2, 40)
  public footerStatus!: string;
}

export class WorkItemDto {
  @IsInt()
  @Min(1)
  public azureId!: number;

  @IsString()
  @Length(1, 500)
  public title!: string;

  @IsString()
  @Length(1, 100)
  public type!: string;

  @IsString()
  @Length(1, 100)
  public state!: string;

  @IsString()
  @Length(1, 500)
  public iterationPath!: string;

  @IsString()
  @Length(1, 150)
  public iterationName!: string;

  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  public tags!: string[];

  @IsUrl({ protocols: ["https"], require_protocol: true })
  public url!: string;
}

export class InvoiceDraftDto {
  @IsDateString({ strict: true })
  public issueDate!: string;

  @IsString()
  @Matches(CURRENCY_PATTERN)
  public currency!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000_000)
  public subtotal!: number;

  @IsString()
  @MaxLength(80)
  public taxLabel!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000_000)
  public taxAmount!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1_000_000_000)
  public total!: number;

  @IsString()
  @MaxLength(2000)
  public notes!: string;

  @IsDefined()
  @ValidateNested()
  @Type(() => ProfileDto)
  public profile!: ProfileDto;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => WorkItemDto)
  public items!: WorkItemDto[];
}

type ClassConstructor<T extends object> = new () => T;

/** Hydrates and validates a request DTO before it reaches a use case. */
export async function validateDto<T extends object>(
  Dto: ClassConstructor<T>,
  value: unknown
): Promise<T> {
  const instance = plainToInstance(Dto, value);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
    stopAtFirstError: false
  });
  if (errors.length > 0) {
    const detail = Object.fromEntries(
      errors.map((error) => [
        error.property,
        Object.values(error.constraints ?? {}).length > 0
          ? Object.values(error.constraints ?? {})
          : ["El valor enviado no es valido."]
      ])
    );
    throw new ValidationException(detail);
  }
  return instance;
}
