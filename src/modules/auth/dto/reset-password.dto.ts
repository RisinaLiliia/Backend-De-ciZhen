import { ApiProperty } from "@nestjs/swagger";
import { IsString, Matches, MaxLength, MinLength } from "class-validator";

export class ResetPasswordDto {
  @ApiProperty({ example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." })
  @IsString()
  token: string;

  @ApiProperty({ example: "Password1!" })
  @IsString()
  @MinLength(8)
  @MaxLength(64)
  @Matches(/[\p{Lu}]/u, {
    message: "password must contain at least one uppercase letter",
  })
  @Matches(/[\p{Ll}]/u, {
    message: "password must contain at least one lowercase letter",
  })
  @Matches(/\d/, { message: "password must contain at least one digit" })
  @Matches(/[^\p{L}\p{N}]/u, {
    message: "password must contain at least one symbol",
  })
  password: string;
}

