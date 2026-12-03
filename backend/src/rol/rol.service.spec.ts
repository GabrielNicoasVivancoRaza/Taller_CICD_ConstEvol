import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { RolService } from './rol.service';
import { Rol } from './entities/rol.entity';
import { CreateRolDto } from './dto/create-rol.dto';
import { UpdateRolDto } from './dto/update-rol.dto';

type RepoMock = {
  create: jest.Mock<(dto: CreateRolDto) => Rol>;
  save: jest.Mock<(rol: Rol) => Promise<Rol>>;
  find: jest.Mock<() => Promise<Rol[]>>;
  findOneBy: jest.Mock<(where: { id_rol: string }) => Promise<Rol | null>>;
  remove: jest.Mock<(rol: Rol) => Promise<Rol>>;
};

describe('RolService', () => {
  let service: RolService;
  let repo: RepoMock;

  const ejemplo = (overrides: Partial<Rol> = {}): Rol => ({
    id_rol: '7b7f6e2a-7f1a-4d6a-9b1a-1a2b3c4d5e6f',
    nombre: 'Administrador',
    descripcion: 'Acceso total al sistema',
    estado: true,
    ...overrides,
  });

  beforeEach(async () => {
    repo = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOneBy: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolService,
        { provide: getRepositoryToken(Rol), useValue: repo },
      ],
    }).compile();

    service = module.get<RolService>(RolService);
  });

  // ---------- create ----------

  it('C01: crea y guarda un rol (éxito)', async () => {
    // arrange
    const rol = ejemplo();
    const dto: CreateRolDto = { nombre: rol.nombre, descripcion: rol.descripcion ?? undefined };
    repo.create.mockReturnValue(rol);
    repo.save.mockResolvedValue(rol);

    // act
    const resultado = await service.create(dto);

    // assert
    expect(repo.create).toHaveBeenCalledWith(dto);
    expect(repo.save).toHaveBeenCalledWith(rol);
    expect(resultado).toEqual(rol);
  });

  it('C02: propaga el error si el repositorio falla al guardar (nombre duplicado)', async () => {
    // arrange
    const rol = ejemplo();
    const dto: CreateRolDto = { nombre: rol.nombre };
    repo.create.mockReturnValue(rol);
    repo.save.mockRejectedValue(new Error('duplicate key value violates unique constraint "rol_nombre_key"'));

    // act + assert
    await expect(service.create(dto)).rejects.toThrow('rol_nombre_key');
    expect(repo.save).toHaveBeenCalledWith(rol);
  });

  // ---------- findAll ----------

  it('C03: findAll retorna la lista de roles existentes', async () => {
    // arrange
    const lista = [ejemplo(), ejemplo({ id_rol: 'b2c3d4e5-0000-4000-8000-000000000000', nombre: 'Bibliotecario' })];
    repo.find.mockResolvedValue(lista);

    // act
    const resultado = await service.findAll();

    // assert
    expect(repo.find).toHaveBeenCalled();
    expect(resultado).toEqual(lista);
    expect(resultado).toHaveLength(2);
  });

  it('C04: findAll retorna arreglo vacío cuando no hay roles', async () => {
    // arrange
    repo.find.mockResolvedValue([]);

    // act
    const resultado = await service.findAll();

    // assert
    expect(resultado).toEqual([]);
  });

  // ---------- findOne ----------

  it('C05: findOne retorna el rol cuando el UUID existe', async () => {
    // arrange
    const rol = ejemplo();
    repo.findOneBy.mockResolvedValue(rol);

    // act
    const resultado = await service.findOne(rol.id_rol);

    // assert
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: rol.id_rol });
    expect(resultado).toEqual(rol);
  });

  it('C06: findOne rechaza un ID que no existe', async () => {
    // arrange
    const idInexistente = '00000000-0000-0000-0000-000000000000';
    repo.findOneBy.mockResolvedValue(null);

    // act + assert
    await expect(service.findOne(idInexistente)).rejects.toThrow(NotFoundException);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: idInexistente });
  });

  // ---------- update ----------

  it('C07: update combina los cambios y guarda el rol (éxito)', async () => {
    // arrange
    const rol = ejemplo();
    const dto: UpdateRolDto = { descripcion: 'Acceso de solo lectura' };
    const actualizado = { ...rol, ...dto };
    repo.findOneBy.mockResolvedValue(rol);
    repo.save.mockResolvedValue(actualizado);

    // act
    const resultado = await service.update(rol.id_rol, dto);

    // assert
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: rol.id_rol });
    expect(repo.save).toHaveBeenCalledWith(actualizado);
    expect(resultado).toEqual(actualizado);
  });

  it('C08: update rechaza cuando el ID no existe y no guarda nada', async () => {
    // arrange
    const idInexistente = '00000000-0000-0000-0000-000000000000';
    const dto: UpdateRolDto = { descripcion: 'Acceso de solo lectura' };
    repo.findOneBy.mockResolvedValue(null);

    // act + assert
    await expect(service.update(idInexistente, dto)).rejects.toThrow(NotFoundException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  // ---------- remove ----------

  it('C09: remove elimina el rol encontrado (éxito)', async () => {
    // arrange
    const rol = ejemplo();
    repo.findOneBy.mockResolvedValue(rol);
    repo.remove.mockResolvedValue(rol);

    // act
    const resultado = await service.remove(rol.id_rol);

    // assert
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: rol.id_rol });
    expect(repo.remove).toHaveBeenCalledWith(rol);
    expect(resultado).toEqual(rol);
  });

  it('C10: remove rechaza cuando el ID no existe y no llama a remove', async () => {
    // arrange
    const idInexistente = '00000000-0000-0000-0000-000000000000';
    repo.findOneBy.mockResolvedValue(null);

    // act + assert
    await expect(service.remove(idInexistente)).rejects.toThrow(NotFoundException);
    expect(repo.remove).not.toHaveBeenCalled();
  });
});
