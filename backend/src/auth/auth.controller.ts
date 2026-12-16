import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { RegistroDto } from './dto/registro.dto';
import { LoginDto } from './dto/login.dto';
import { VerificarDto } from './dto/verificar.dto';
import { ReenviarDto } from './dto/reenviar.dto';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('registro')
  registro(@Body() dto: RegistroDto) {
    return this.authService.registro(dto);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('verificar')
  verificar(@Body() dto: VerificarDto) {
    return this.authService.verificar(dto);
  }

  @Post('reenviar')
  reenviar(@Body() dto: ReenviarDto) {
    return this.authService.reenviar(dto);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('perfil')
  perfil(@Req() req: { user: unknown }) {
    return req.user;
  }

  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles('ADMINISTRADOR')
  @Get('admin/usuarios')
  adminUsuarios() {
    return this.authService.listarUsuarios();
  }
}
