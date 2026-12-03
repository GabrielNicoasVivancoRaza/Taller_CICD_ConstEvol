import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { PersonaService } from './persona.service';
import { Persona } from './entities/persona.entity';
import { CreatePersonaDto } from './dto/create-persona.dto';
import { UpdatePersonaDto } from './dto/update-persona.dto';

type RepoMock = {
  create: jest.Mock<(dto: CreatePersonaDto) => Persona>;
  save: jest.Mock<(persona: Persona) => Promise<Persona>>;
  find: jest.Mock<() => Promise<Persona[]>>;
  findOneBy: jest.Mock<(where: { id_persona: string }) => Promise<Persona | null>>;
  remove: jest.Mock<(persona: Persona) => Promise<Persona>>;
};

describe('PersonaService', () => {
  let service: PersonaService;
  let repo: RepoMock;

  // ejemplo ya trae un id, como si viniera de la BD
  const ejemplo = (overrides: Partial<Persona> = {}): Persona => ({
    id_persona: '550e8400-e29b-41d4-a716-446655440000',
    nombres: 'Yaisa',
    apellidos: 'Padilla',
    identificacion: '1726385162',
    correo: 'yai@gmail.com',
    telefono: '0984237004',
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
        PersonaService,
        {
          provide: getRepositoryToken(Persona),
          useValue: repo,
        },
      ],
    }).compile();

    service = module.get<PersonaService>(PersonaService);
  });

  // ---------- create ----------

  it('C01: crea y guarda una persona (éxito)', async () => {
    // arrange
    const persona = ejemplo();
    const dto: CreatePersonaDto = {
      nombres: persona.nombres,
      apellidos: persona.apellidos,
      identificacion: persona.identificacion,
      correo: persona.correo,
      telefono: persona.telefono ?? undefined,
    };
    repo.create.mockReturnValue(persona);
    repo.save.mockResolvedValue(persona);

    // act
    const resultado = await service.create(dto);

    // assert
    expect(repo.create).toHaveBeenCalledWith(dto);
    expect(repo.save).toHaveBeenCalledWith(persona);
    // ASERCION INCORRECTA TEMPORAL - solo para el ejercicio de deteccion de fallo en CI
    expect(resultado).toEqual({ ...persona, nombres: 'NombreIncorrecto' });
  });

  it('C02: propaga el error si el repositorio falla al guardar', async () => {
    // arrange
    const persona = ejemplo();
    const dto: CreatePersonaDto = {
      nombres: persona.nombres,
      apellidos: persona.apellidos,
      identificacion: persona.identificacion,
      correo: persona.correo,
    };
    repo.create.mockReturnValue(persona);
    repo.save.mockRejectedValue(new Error('duplicate key value violates unique constraint'));

    // act + assert
    await expect(service.create(dto)).rejects.toThrow(
      'duplicate key value violates unique constraint',
    );
    expect(repo.save).toHaveBeenCalledWith(persona);
  });

  // ---------- findAll ----------

  it('C03: findAll retorna la lista de personas existentes', async () => {
    // arrange
    const lista = [ejemplo(), ejemplo({ id_persona: 'a1b2c3d4-0000-4000-8000-000000000000', identificacion: '0102030405' })];
    repo.find.mockResolvedValue(lista);

    // act
    const resultado = await service.findAll();

    // assert
    expect(repo.find).toHaveBeenCalled();
    expect(resultado).toEqual(lista);
    expect(resultado).toHaveLength(2);
  });

  it('C04: findAll retorna arreglo vacío cuando no hay personas', async () => {
    // arrange
    repo.find.mockResolvedValue([]);

    // act
    const resultado = await service.findAll();

    // assert
    expect(resultado).toEqual([]);
  });

  // ---------- findOne ----------

  it('C05: findOne retorna la persona cuando el UUID existe', async () => {
    // arrange
    const persona = ejemplo();
    repo.findOneBy.mockResolvedValue(persona);

    // act
    const resultado = await service.findOne(persona.id_persona);

    // assert
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: persona.id_persona });
    expect(resultado).toEqual(persona);
  });

  it('C06: findOne rechaza un ID que no existe', async () => {
    // arrange
    const idInexistente = '00000000-0000-0000-0000-000000000000';
    repo.findOneBy.mockResolvedValue(null);

    // act + assert
    await expect(service.findOne(idInexistente)).rejects.toThrow(NotFoundException);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: idInexistente });
  });
 
  // ---------- update ----------

  it('C07: update combina los cambios y guarda la persona (éxito)', async () => {
    // arrange
    const persona = ejemplo();
    const dto: UpdatePersonaDto = { telefono: '0989898980' };
    const actualizada = { ...persona, ...dto };
    repo.findOneBy.mockResolvedValue(persona);
    repo.save.mockResolvedValue(actualizada);

    // act
    const resultado = await service.update(persona.id_persona, dto);

    // assert
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: persona.id_persona });
    expect(repo.save).toHaveBeenCalledWith(actualizada);
    expect(resultado).toEqual(actualizada);
  });

  it('C08: update rechaza cuando el ID no existe y no guarda nada', async () => {
    // arrange
    const idInexistente = '00000000-0000-0000-0000-000000000000';
    const dto: UpdatePersonaDto = { telefono: '0989898980' };
    repo.findOneBy.mockResolvedValue(null);

    // act + assert
    await expect(service.update(idInexistente, dto)).rejects.toThrow(NotFoundException);
    expect(repo.save).not.toHaveBeenCalled();
  });

  // ---------- remove ----------

  it('C09: remove elimina la persona encontrada (éxito)', async () => {
    // arrange
    const persona = ejemplo();
    repo.findOneBy.mockResolvedValue(persona);
    repo.remove.mockResolvedValue(persona);

    // act
    const resultado = await service.remove(persona.id_persona);

    // assert
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_persona: persona.id_persona });
    expect(repo.remove).toHaveBeenCalledWith(persona);
    expect(resultado).toEqual(persona);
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
