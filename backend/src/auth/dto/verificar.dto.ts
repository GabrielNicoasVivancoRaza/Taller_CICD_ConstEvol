import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class VerificarDto {
  @IsString()
  @IsNotEmpty()
  username!: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'codigo debe tener exactamente 6 digitos' })
  codigo!: string;
}
