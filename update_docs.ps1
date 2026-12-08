$m = Get-Content "D:\Info Usuarios\SENA\Desktop\Apps REA\multiLector\MEMORY.md" -Raw
$add = Get-Content "D:\Info Usuarios\SENA\Desktop\Apps REA\multiLector\local_deploy.md" -Raw
Set-Content "D:\Info Usuarios\SENA\Desktop\Apps REA\multiLector\MEMORY.md" ($m + "`n" + $add) -Encoding UTF8

$a = Get-Content "D:\Info Usuarios\SENA\Desktop\Apps REA\multiLector\AGENTS.md" -Raw
$add2 = Get-Content "D:\Info Usuarios\SENA\Desktop\Apps REA\multiLector\local_deploy.md" -Raw
Set-Content "D:\Info Usuarios\SENA\Desktop\Apps REA\multiLector\AGENTS.md" ($a + "`n" + $add2) -Encoding UTF8

Write-Host "archivos actualizados"
