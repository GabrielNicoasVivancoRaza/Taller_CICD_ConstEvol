import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('usuario')
export class Usuario {
  @PrimaryGeneratedColumn('uuid')
  id_usuario!: string;

  @Column({ type: 'uuid' })
  id_persona!: string;

  @Column({ type: 'varchar', length: 50, unique: true })
  username!: string;

  @Column({ type: 'varchar', length: 255 })
  password_hash!: string;

  @Column({ type: 'boolean', default: true })
  estado!: boolean;

  @Column({ type: 'timestamp' })
  fecha_creacion!: Date;

  @Column({ type: 'boolean', default: false })
  correo_verificado!: boolean;
}
