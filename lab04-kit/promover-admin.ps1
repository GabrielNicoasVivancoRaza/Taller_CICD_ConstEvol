# Asigna el rol ADMINISTRADOR a un usuario existente en biblioteca_db, sin quitarle LECTOR.
# Uso: powershell -ExecutionPolicy Bypass -File .\lab04-kit\promover-admin.ps1 -Username <username>

param(
    [Parameter(Mandatory = $true)]
    [string]$Username
)

$sql = @"
INSERT INTO usuario_rol (id_usuario, id_rol, fecha_asignacion, estado)
SELECT u.id_usuario, r.id_rol, NOW(), TRUE
FROM usuario u, rol r
WHERE u.username = '$Username' AND r.nombre = 'ADMINISTRADOR'
ON CONFLICT (id_usuario, id_rol) DO UPDATE SET estado = TRUE;
"@

docker compose exec -T postgres psql -U biblioteca -d biblioteca_db -c $sql
