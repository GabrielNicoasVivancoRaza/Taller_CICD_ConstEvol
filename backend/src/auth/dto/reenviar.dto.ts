import { IsNotEmpty, IsString } from 'class-validator';

export class ReenviarDto {
  @IsString()
  @IsNotEmpty()
  username!: string;
}
