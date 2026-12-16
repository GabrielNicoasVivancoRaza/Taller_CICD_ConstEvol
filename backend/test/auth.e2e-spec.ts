import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { PersonaModule } from '../src/persona/persona.module';
import { RolModule } from '../src/rol/rol.module';
import { MailService } from '../src/auth/mail.service';

describe('Auth (integracion HTTP - biblioteca_test)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let ultimoCodigo = '';

  const mailMock = {
    enviarCodigo: jest.fn(async (_correo: string, codigo: string) => {
      ultimoCodigo = codigo;
    }),
  };

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        TypeOrmModule.forRoot({
          type: 'postgres',
          host: process.env.DB_HOST ?? 'localhost',
          port: Number(process.env.DB_PORT ?? 5434),
          username: process.env.DB_USERNAME ?? 'biblioteca',
          password: process.env.DB_PASSWORD,
          database: 'biblioteca_test',
          autoLoadEntities: true,
          synchronize: false,
        }),
        PersonaModule,
        RolModule,
        AuthModule,
      ],
    })
      .overrideProvider(MailService)
      .useValue(mailMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  const marca = () => Date.now().toString().slice(-8);

  function datosRegistro(sufijo: string) {
    const m = marca();
    return {
      nombres: 'Integracion',
      apellidos: 'Auth',
      identificacion: `L4-${m}`,
      correo: `auth.${m}@example.test`,
      username: `auth_${m}_${sufijo}`,
      password: 'ClaveSegura2026!',
    };
  }

  it('I01: el registro crea Persona, Usuario y UsuarioRol, y prepara un correo', async () => {
    const dto = datosRegistro('reg');

    const respuesta = await request(app.getHttpServer()).post('/auth/registro').send(dto);

    expect(respuesta.status).toBe(201);
    expect(mailMock.enviarCodigo).toHaveBeenCalledWith(dto.correo, expect.any(String));

    const usuario = await dataSource.query('SELECT id_usuario FROM usuario WHERE username=$1', [dto.username]);
    expect(usuario).toHaveLength(1);
    const persona = await dataSource.query('SELECT id_persona FROM persona WHERE identificacion=$1', [
      dto.identificacion,
    ]);
    expect(persona).toHaveLength(1);
    const usuarioRol = await dataSource.query('SELECT id_usuario_rol FROM usuario_rol WHERE id_usuario=$1', [
      usuario[0].id_usuario,
    ]);
    expect(usuarioRol).toHaveLength(1);
  });

  it('I02: rechaza un registro duplicado con HTTP 409', async () => {
    const dto = datosRegistro('dup');
    await request(app.getHttpServer()).post('/auth/registro').send(dto).expect(201);

    const respuesta = await request(app.getHttpServer()).post('/auth/registro').send(dto);
    expect(respuesta.status).toBe(409);
  });

  it('I03: un fallo interno revierte Persona + Usuario + UsuarioRol (rollback)', async () => {
    const dto = datosRegistro('rollback');

    await dataSource.query(`
      CREATE OR REPLACE FUNCTION trg_fallo_lab04() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'fallo controlado del laboratorio 04';
      END;
      $$ LANGUAGE plpgsql;
    `);
    await dataSource.query(`
      CREATE TRIGGER disparador_fallo_lab04
      BEFORE INSERT ON verificacion_usuario
      FOR EACH ROW EXECUTE FUNCTION trg_fallo_lab04();
    `);

    try {
      const respuesta = await request(app.getHttpServer()).post('/auth/registro').send(dto);
      expect(respuesta.status).toBeGreaterThanOrEqual(500);
    } finally {
      await dataSource.query('DROP TRIGGER IF EXISTS disparador_fallo_lab04 ON verificacion_usuario');
      await dataSource.query('DROP FUNCTION IF EXISTS trg_fallo_lab04');
    }

    const persona = await dataSource.query('SELECT id_persona FROM persona WHERE identificacion=$1', [
      dto.identificacion,
    ]);
    const usuario = await dataSource.query('SELECT id_usuario FROM usuario WHERE username=$1', [dto.username]);
    expect(persona).toHaveLength(0);
    expect(usuario).toHaveLength(0);
  });

  it('I04: el login se bloquea con 401 si el correo no ha sido verificado', async () => {
    const dto = datosRegistro('login401');
    await request(app.getHttpServer()).post('/auth/registro').send(dto).expect(201);

    const respuesta = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: dto.username, password: dto.password });

    expect(respuesta.status).toBe(401);
  });

  it('I05: un codigo incorrecto falla con 400 y el codigo correcto activa la cuenta', async () => {
    const dto = datosRegistro('otp');
    await request(app.getHttpServer()).post('/auth/registro').send(dto).expect(201);
    const codigo = ultimoCodigo;
    const codigoFalso = codigo === '000000' ? '111111' : '000000';

    const incorrecto = await request(app.getHttpServer())
      .post('/auth/verificar')
      .send({ username: dto.username, codigo: codigoFalso });
    expect(incorrecto.status).toBe(400);

    const correcto = await request(app.getHttpServer())
      .post('/auth/verificar')
      .send({ username: dto.username, codigo });
    expect(correcto.status).toBe(201);

    const reutilizado = await request(app.getHttpServer())
      .post('/auth/verificar')
      .send({ username: dto.username, codigo });
    expect(reutilizado.status).toBe(400);
  });

  it('I06: credenciales validas reciben JWT; invalidas reciben 401', async () => {
    const dto = datosRegistro('jwt');
    await request(app.getHttpServer()).post('/auth/registro').send(dto).expect(201);
    await request(app.getHttpServer())
      .post('/auth/verificar')
      .send({ username: dto.username, codigo: ultimoCodigo })
      .expect(201);

    const malas = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: dto.username, password: 'Incorrecta2026!' });
    expect(malas.status).toBe(401);

    const buenas = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: dto.username, password: dto.password });
    expect(buenas.status).toBe(201);
    expect(buenas.body).toHaveProperty('access_token');
    expect(buenas.body.token_type).toBe('Bearer');
  });

  it('I07: sin token HTTP 401 y lector sin rol administrador HTTP 403', async () => {
    const dto = datosRegistro('perfil');
    await request(app.getHttpServer()).post('/auth/registro').send(dto).expect(201);
    await request(app.getHttpServer())
      .post('/auth/verificar')
      .send({ username: dto.username, codigo: ultimoCodigo })
      .expect(201);
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: dto.username, password: dto.password });
    const token = login.body.access_token as string;

    await request(app.getHttpServer()).get('/auth/perfil').expect(401);
    const perfil = await request(app.getHttpServer())
      .get('/auth/perfil')
      .set('Authorization', `Bearer ${token}`);
    expect(perfil.status).toBe(200);
    expect(perfil.body.roles).toContain('LECTOR');

    await request(app.getHttpServer()).get('/persona').expect(401);
    const personaLector = await request(app.getHttpServer())
      .get('/persona')
      .set('Authorization', `Bearer ${token}`);
    expect(personaLector.status).toBe(403);
  });

  it('I08: al asignar ADMINISTRADOR se autoriza sin cambiar la API', async () => {
    const dto = datosRegistro('admin');
    await request(app.getHttpServer()).post('/auth/registro').send(dto).expect(201);
    await request(app.getHttpServer())
      .post('/auth/verificar')
      .send({ username: dto.username, codigo: ultimoCodigo })
      .expect(201);

    await dataSource.query(
      `INSERT INTO usuario_rol (id_usuario, id_rol, fecha_asignacion, estado)
       SELECT u.id_usuario, r.id_rol, NOW(), TRUE
       FROM usuario u, rol r
       WHERE u.username=$1 AND r.nombre='ADMINISTRADOR'`,
      [dto.username],
    );

    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: dto.username, password: dto.password });
    const token = login.body.access_token as string;

    const admin = await request(app.getHttpServer())
      .get('/auth/admin/usuarios')
      .set('Authorization', `Bearer ${token}`);
    expect(admin.status).toBe(200);

    const persona = await request(app.getHttpServer())
      .get('/persona')
      .set('Authorization', `Bearer ${token}`);
    expect(persona.status).toBe(200);
  });
});
