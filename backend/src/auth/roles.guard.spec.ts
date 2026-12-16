import { describe, expect, it } from '@jest/globals';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

function crearContexto(usuario: { roles?: string[] } | undefined): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user: usuario }) }),
  } as unknown as ExecutionContext;
}

function crearGuard(permitidos: string[] | undefined): RolesGuard {
  const reflector = {
    getAllAndOverride: () => permitidos,
  } as unknown as Reflector;
  return new RolesGuard(reflector);
}

describe('RolesGuard', () => {
  it('R01: permite el acceso si la ruta no exige roles', () => {
    const guard = crearGuard(undefined);
    expect(guard.canActivate(crearContexto(undefined))).toBe(true);
  });

  it('R02: permite el acceso si el usuario tiene un rol requerido', () => {
    const guard = crearGuard(['ADMINISTRADOR']);
    expect(guard.canActivate(crearContexto({ roles: ['LECTOR', 'ADMINISTRADOR'] }))).toBe(true);
  });

  it('R03: rechaza con 403 si el usuario no tiene el rol requerido', () => {
    const guard = crearGuard(['ADMINISTRADOR']);
    expect(() => guard.canActivate(crearContexto({ roles: ['LECTOR'] }))).toThrow(ForbiddenException);
  });

  it('R04: rechaza con 403 si no hay usuario autenticado en la peticion', () => {
    const guard = crearGuard(['LECTOR']);
    expect(() => guard.canActivate(crearContexto(undefined))).toThrow(ForbiddenException);
  });
});
