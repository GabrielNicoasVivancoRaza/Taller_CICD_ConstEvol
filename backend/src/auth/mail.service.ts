import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly transporter: Transporter;

  constructor(private readonly config: ConfigService) {
    this.transporter = createTransport({
      host: this.config.get<string>('SMTP_HOST', '127.0.0.1'),
      port: this.config.get<number>('SMTP_PORT', 1025),
      secure: false,
    });
  }

  async enviarCodigo(correo: string, codigo: string): Promise<void> {
    await this.transporter.sendMail({
      from: 'Biblioteca laboratorio <no-reply@biblioteca.local>',
      to: correo,
      subject: 'Codigo de verificacion - biblioteca',
      text: `Codigo: ${codigo}. Caduca en 10 minutos. No lo compartas.`,
    });
  }
}
