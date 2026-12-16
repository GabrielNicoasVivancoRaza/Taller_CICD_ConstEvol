import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomInt, timingSafeEqual } from 'crypto';

@Injectable()
export class CodigoService {
  constructor(private readonly config: ConfigService) {}

  generar(): { codigo: string; resumen: string } {
    const codigo = randomInt(0, 1_000_000).toString().padStart(6, '0');
    return { codigo, resumen: this.resumir(codigo) };
  }

  resumir(codigo: string): string {
    const pepper = this.config.getOrThrow<string>('OTP_PEPPER');
    return createHmac('sha256', pepper).update(codigo).digest('hex');
  }

  validar(codigo: string, resumen: string): boolean {
    if (!/^\d{6}$/.test(codigo) || !/^[a-f0-9]{64}$/.test(resumen)) return false;
    const calculado = this.resumir(codigo);
    return timingSafeEqual(Buffer.from(calculado, 'hex'), Buffer.from(resumen, 'hex'));
  }
}
