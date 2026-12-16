import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('usuario_rol')
export class UsuarioRol {
  @PrimaryGeneratedColumn('uuid')
  id_usuario_rol!: string;

  @Column({ type: 'uuid' })
  id_usuario!: string;

  @Column({ type: 'uuid' })
  id_rol!: string;

  @Column({ type: 'timestamp' })
  fecha_asignacion!: Date;

  @Column({ type: 'boolean', default: true })
  estado!: boolean;
}
