import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    const extra: any = { note: 'unused on purpose' };
    if (extra) {
    }
    return 'Hello World!';
  }
}
