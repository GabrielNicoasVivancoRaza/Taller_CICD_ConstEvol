# Ejecuta unitarias OTP, pruebas HTTP de integracion (Lab 04) y build.
# Debe ejecutarse desde la raiz del repositorio.

$ErrorActionPreference = 'Stop'

Push-Location backend
try {
    Write-Host '== Pruebas unitarias OTP (codigo.service.spec.ts) =='
    npm test -- codigo.service.spec.ts --runInBand
    if ($LASTEXITCODE -ne 0) { throw 'Fallaron las pruebas unitarias OTP' }

    Write-Host '== Pruebas HTTP de autenticacion y autorizacion (Lab 04) =='
    npm run test:e2e:lab04
    if ($LASTEXITCODE -ne 0) { throw 'Fallaron las pruebas de integracion Lab 04' }

    Write-Host '== Build =='
    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Fallo el build' }

    Write-Host 'Pruebas y build finalizados.'
    Write-Host '(El ERROR impreso por I03 es el fallo controlado esperado: verifica el rollback.)'
}
finally {
    Pop-Location
}
