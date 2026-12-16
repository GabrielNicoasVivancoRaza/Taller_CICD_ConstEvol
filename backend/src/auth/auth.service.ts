import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { DataSource, Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { Usuario } from './entities/usuario.entity';
import { UsuarioRol } from './entities/usuario-rol.entity';
import { VerificacionUsuario } from './entities/verificacion-usuario.entity';
import { Persona } from '../persona/entities/persona.entity';
import { Rol } from '../rol/entities/rol.entity';
import { RegistroDto } from './dto/registro.dto';
import { LoginDto } from './dto/login.dto';
import { VerificarDto } from './dto/verificar.dto';
import { ReenviarDto } from './dto/reenviar.dto';
import { CodigoService } from './codigo.service';
import { MailService } from './mail.service';

const DURACION_CODIGO_MS = 10 * 60 * 1000;
const MAX_INTENTOS = 5;

@Injectable()
export class AuthService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly jwtService: JwtService,
    private readonly codigoService: CodigoService,
    private readonly mailService: MailService,
    @InjectRepository(Usuario) private readonly usuarios: Repository<Usuario>,
  ) {}

  async registro(dto: RegistroDto) {
    let usuarioId = '';
    let codigoPlano = '';

    try {
      await this.dataSource.transaction(async (manager) => {
        const persona = await manager.save(
          Persona,
          manager.create(Persona, {
            nombres: dto.nombres,
            apellidos: dto.apellidos,
            identificacion: dto.identificacion,
            correo: dto.correo,
            telefono: dto.telefono,
          }),
        );

        const passwordHash = await bcrypt.hash(dto.password, 10);
        const usuario = await manager.save(
          Usuario,
          manager.create(Usuario, {
            id_persona: persona.id_persona,
            username: dto.username,
            password_hash: passwordHash,
            fecha_creacion: new Date(),
            correo_verificado: false,
          }),
        );
        usuarioId = usuario.id_usuario;

        const rolLector = await manager.findOneBy(Rol, { nombre: 'LECTOR' });
        if (!rolLector) {
          throw new Error('El rol LECTOR no esta configurado en la base de datos');
        }
        await manager.save(
          UsuarioRol,
          manager.create(UsuarioRol, {
            id_usuario: usuario.id_usuario,
            id_rol: rolLector.id_rol,
            fecha_asignacion: new Date(),
          }),
        );

        const { codigo, resumen } = this.codigoService.generar();
        codigoPlano = codigo;
        await manager.save(
          VerificacionUsuario,
          manager.create(VerificacionUsuario, {
            id_usuario: usuario.id_usuario,
            codigo_hash: resumen,
            expira_en: new Date(Date.now() + DURACION_CODIGO_MS),
            fecha_creacion: new Date(),
          }),
        );
      });
    } catch (error: unknown) {
      if ((error as { code?: string })?.code === '23505') {
        throw new ConflictException('La identificacion, el correo o el username ya estan registrados');
      }
      throw error;
    }

    await this.mailService.enviarCodigo(dto.correo, codigoPlano);
    return { id_usuario: usuarioId, username: dto.username };
  }

  async verificar(dto: VerificarDto) {
    const usuario = await this.usuarios.findOneBy({ username: dto.username });
    if (!usuario) {
      throw new BadRequestException('Solicitud invalida');
    }

    const verificaciones = this.dataSource.getRepository(VerificacionUsuario);
    const verificacion = await verificaciones.findOne({
      where: { id_usuario: usuario.id_usuario, usado: false },
      order: { fecha_creacion: 'DESC' },
    });

    if (
      !verificacion ||
      verificacion.expira_en.getTime() < Date.now() ||
      verificacion.intentos >= MAX_INTENTOS
    ) {
      throw new BadRequestException('Codigo invalido o vencido');
    }

    const esValido = this.codigoService.validar(dto.codigo, verificacion.codigo_hash);
    if (!esValido) {
      verificacion.intentos += 1;
      await verificaciones.save(verificacion);
      throw new BadRequestException('Codigo incorrecto');
    }

    verificacion.usado = true;
    await verificaciones.save(verificacion);
    usuario.correo_verificado = true;
    await this.usuarios.save(usuario);
    return { verificado: true };
  }

  async reenviar(dto: ReenviarDto) {
    const usuario = await this.usuarios.findOneBy({ username: dto.username });
    if (!usuario) {
      throw new BadRequestException('Solicitud invalida');
    }
    if (usuario.correo_verificado) {
      throw new BadRequestException('La cuenta ya esta verificada');
    }

    const personas = this.dataSource.getRepository(Persona);
    const persona = await personas.findOneBy({ id_persona: usuario.id_persona });

    const { codigo, resumen } = this.codigoService.generar();
    const verificaciones = this.dataSource.getRepository(VerificacionUsuario);
    await verificaciones.save(
      verificaciones.create({
        id_usuario: usuario.id_usuario,
        codigo_hash: resumen,
        expira_en: new Date(Date.now() + DURACION_CODIGO_MS),
        fecha_creacion: new Date(),
      }),
    );

    await this.mailService.enviarCodigo(persona!.correo, codigo);
    return { reenviado: true };
  }

  async login(dto: LoginDto) {
    const usuario = await this.usuarios.findOneBy({ username: dto.username });
    if (!usuario) {
      throw new UnauthorizedException();
    }
    const coincide = await bcrypt.compare(dto.password, usuario.password_hash);
    if (!coincide) {
      throw new UnauthorizedException();
    }
    if (!usuario.correo_verificado) {
      throw new UnauthorizedException('Correo no verificado');
    }

    const access_token = await this.jwtService.signAsync({
      sub: usuario.id_usuario,
      username: usuario.username,
    });
    return { access_token, token_type: 'Bearer', expires_in: '30m' };
  }

  async listarUsuarios() {
    const usuarios = await this.usuarios.find();
    return usuarios.map((u) => ({
      username: u.username,
      correo_verificado: u.correo_verificado,
      estado: u.estado,
    }));
  }
}
