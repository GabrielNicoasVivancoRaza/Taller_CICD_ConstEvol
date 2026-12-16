import { describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { CodigoService } from './codigo.service';

function crearServicio(): CodigoService {
  const config = {
    getOrThrow: () => 'pepper-de-prueba-2026',
  } as unknown as ConfigService;
  return new CodigoService(config);
}

describe('CodigoService', () => {
  it('U01: genera un codigo de seis digitos', () => {
    const servicio = crearServicio();
    const { codigo } = servicio.generar();
    expect(codigo).toMatch(/^\d{6}$/);
  });

  it('U02: nunca almacena el codigo en texto plano (resumen de 64 caracteres hex)', () => {
    const servicio = crearServicio();
    const { codigo, resumen } = servicio.generar();
    expect(resumen).not.toBe(codigo);
    expect(resumen).toMatch(/^[a-f0-9]{64}$/);
  });

  it('U03: distingue un codigo correcto de uno incorrecto', () => {
    const servicio = crearServicio();
    const { codigo, resumen } = servicio.generar();
    const otroCodigo = codigo === '000000' ? '111111' : '000000';

    expect(servicio.validar(codigo, resumen)).toBe(true);
    expect(servicio.validar(otroCodigo, resumen)).toBe(false);
  });
});
