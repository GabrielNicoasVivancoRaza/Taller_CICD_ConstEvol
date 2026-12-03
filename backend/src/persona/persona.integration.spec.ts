import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { PersonaService } from './persona.service';
import { Persona } from './entities/persona.entity';

describe('PersonaService (integracion con PostgreSQL)', () => {
  let moduleRef: TestingModule;
  let service: PersonaService;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          host: 'localhost',
          port: 5435,
          username: 'biblioteca_test',
          password: process.env.DB_TEST_PASSWORD,
          database: 'biblioteca_test_db',
          entities: [Persona],
          synchronize: false,
        }),
        TypeOrmModule.forFeature([Persona]),
      ],
      providers: [PersonaService],
    }).compile();

    service = moduleRef.get<PersonaService>(PersonaService);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  it('IT01: crea una persona y la persiste en PostgreSQL', async () => {
    // arrange
    const dto = {
      nombres: 'Integracion',
      apellidos: 'Prueba',
      identificacion: `IT-${Date.now()}`,
      correo: 'integracion@example.com',
      telefono: '0990000000',
    };

    // act
    const creada = await service.create(dto);

    // assert
    expect(creada.id_persona).toBeDefined();
    expect(creada.identificacion).toBe(dto.identificacion);

    // limpieza
    await service.remove(creada.id_persona);
  });

  it('IT02: encuentra una persona previamente creada por su UUID', async () => {
    // arrange
    const creada = await service.create({
      nombres: 'Buscar',
      apellidos: 'Persona',
      identificacion: `IT-${Date.now()}-F`,
      correo: 'buscar@example.com',
    });

    // act
    const encontrada = await service.findOne(creada.id_persona);

    // assert
    expect(encontrada.id_persona).toBe(creada.id_persona);
    // ASERCION INCORRECTA TEMPORAL - solo para fallar unicamente el job integracion-postgresql
    expect(encontrada.nombres).toBe('NombreQueNoCoincide');

    // limpieza
    await service.remove(creada.id_persona);
  });

  it('IT03: actualiza una persona existente', async () => {
    // arrange
    const creada = await service.create({
      nombres: 'Actualizar',
      apellidos: 'Persona',
      identificacion: `IT-${Date.now()}-U`,
      correo: 'actualizar@example.com',
      telefono: '0991111111',
    });

    // act
    const actualizada = await service.update(creada.id_persona, { telefono: '0992222222' });

    // assert
    expect(actualizada.telefono).toBe('0992222222');

    // limpieza
    await service.remove(creada.id_persona);
  });

  it('IT04: elimina una persona y deja de encontrarla', async () => {
    // arrange
    const creada = await service.create({
      nombres: 'Eliminar',
      apellidos: 'Persona',
      identificacion: `IT-${Date.now()}-D`,
      correo: 'eliminar@example.com',
    });

    // act
    await service.remove(creada.id_persona);

    // assert
    await expect(service.findOne(creada.id_persona)).rejects.toThrow(NotFoundException);
  });

  it('IT05: findOne rechaza un UUID que no existe en la base real', async () => {
    // arrange
    const idInexistente = '00000000-0000-0000-0000-000000000000';

    // act + assert
    await expect(service.findOne(idInexistente)).rejects.toThrow(NotFoundException);
  });
});
