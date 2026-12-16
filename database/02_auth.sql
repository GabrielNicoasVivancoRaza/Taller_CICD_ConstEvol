-- Migracion incremental Laboratorio 04: verificacion de correo y roles iniciales

ALTER TABLE usuario
  ADD COLUMN IF NOT EXISTS correo_verificado BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS verificacion_usuario (
  id_verificacion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id_usuario UUID NOT NULL,
  codigo_hash VARCHAR(64) NOT NULL,
  expira_en TIMESTAMP NOT NULL,
  intentos INTEGER NOT NULL DEFAULT 0,
  usado BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_verificacion_usuario_usuario
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
);

INSERT INTO rol (nombre, descripcion, estado)
VALUES
  ('ADMINISTRADOR', 'Acceso total al sistema', TRUE),
  ('LECTOR', 'Acceso de solo lectura', TRUE)
ON CONFLICT (nombre) DO NOTHING;
