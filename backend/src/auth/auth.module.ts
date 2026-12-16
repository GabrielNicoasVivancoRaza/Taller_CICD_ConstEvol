import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CodigoService } from './codigo.service';
import { MailService } from './mail.service';
import { JwtStrategy } from './jwt.strategy';
import { RolesGuard } from './roles.guard';
import { Usuario } from './entities/usuario.entity';
import { UsuarioRol } from './entities/usuario-rol.entity';
import { VerificacionUsuario } from './entities/verificacion-usuario.entity';
import { Persona } from '../persona/entities/persona.entity';
import { Rol } from '../rol/entities/rol.entity';

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: '30m' },
      }),
    }),
    TypeOrmModule.forFeature([Usuario, UsuarioRol, VerificacionUsuario, Persona, Rol]),
  ],
  controllers: [AuthController],
  providers: [AuthService, CodigoService, MailService, JwtStrategy, RolesGuard],
  exports: [RolesGuard],
})
export class AuthModule {}
