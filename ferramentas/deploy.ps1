# Publica a versão da main no servidor deste PC (rodado pela Action do GitHub no runner "cerco").
#  1. atualiza a pasta do servidor (cerco-servidor) para a main do GitHub
#  2. instala as dependências
#  3. reinicia o servidor pela tarefa agendada "CERCO Servidor" (que também liga sozinha quando o Windows inicia)
#  4. espera o link novo para os amigos e mostra no resumo da Action
param(
  [string]$Servidor = 'C:\ESTUDIO-VIDEOS\JOGOS\cerco-servidor',
  [string]$Dev = 'C:\ESTUDIO-VIDEOS\JOGOS\cerco',
  [string]$Repo = 'https://github.com/viniciusguilhon-gm/cerco.git',
  [string]$Dados = 'C:\ESTUDIO-VIDEOS\JOGOS\cerco\dados'
)
$ErrorActionPreference = 'Stop'
$tarefa = 'CERCO Servidor'

# 1) código
if (-not (Test-Path (Join-Path $Servidor '.git'))) { git clone --quiet $Repo $Servidor }
git -C $Servidor fetch --quiet origin main
git -C $Servidor reset --quiet --hard origin/main   # a pasta do servidor não é editada à mão
$versao = git -C $Servidor log -1 --format='%h %s'
Write-Host "Versão: $versao"

# 2) dependências e o túnel (o cloudflared não vai para o GitHub: copia do PC)
Push-Location $Servidor
npm ci --omit=dev --no-audit --no-fund --loglevel=error
Pop-Location
$cf = Join-Path $Servidor 'ferramentas\cloudflared.exe'
if (-not (Test-Path $cf) -and (Test-Path (Join-Path $Dev 'ferramentas\cloudflared.exe'))) { Copy-Item (Join-Path $Dev 'ferramentas\cloudflared.exe') $cf }

# 3) tarefa agendada (criada uma vez; liga junto com o Windows) e reinício
$script = Join-Path $Servidor 'ferramentas\iniciar-servidor.ps1'
if (-not (Get-ScheduledTask -TaskName $tarefa -ErrorAction SilentlyContinue)) {
  $acao = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`" -Pasta `"$Servidor`" -Dados `"$Dados`""
  $gat = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
  $cfg = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName $tarefa -Action $acao -Trigger $gat -Settings $cfg -Description 'Servidor do jogo CERCO (atualizado pela Action do GitHub)' | Out-Null
  Write-Host "Tarefa agendada '$tarefa' criada."
}
Stop-ScheduledTask -TaskName $tarefa -ErrorAction SilentlyContinue
# derruba o servidor antigo na porta 3000 (de qualquer pasta) e o túnel dele
$con = Get-NetTCPConnection -State Listen -LocalPort 3000 -ErrorAction SilentlyContinue
foreach ($c in $con) {
  Get-CimInstance Win32_Process -Filter "ParentProcessId=$($c.OwningProcess) AND Name='cloudflared.exe'" | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
}
Start-Sleep 2
Start-ScheduledTask -TaskName $tarefa

# 4) espera subir e o link aparecer
$log = Join-Path $Servidor 'servidor.log'; $link = $null
for ($i = 0; $i -lt 45 -and -not $link; $i++) {
  Start-Sleep 2
  if (Test-Path $log) { $m = Select-String -Path $log -Pattern 'https://\S+trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -Last 1; if ($m) { $link = $m.Matches[0].Value } }
}
try { $code = (Invoke-WebRequest http://localhost:3000 -UseBasicParsing -TimeoutSec 10).StatusCode } catch { $code = 0 }
if ($code -ne 200) { if (Test-Path $log) { Get-Content $log -Tail 30 }; throw 'O servidor não respondeu em http://localhost:3000' }
Write-Host "Servidor no ar: http://localhost:3000"
Write-Host "Link para os amigos: $link"
if ($env:GITHUB_STEP_SUMMARY) {
  "### CERCO publicado`n`n- Versão: ``$versao```n- Link para os amigos: $link`n- No PC: http://localhost:3000" | Out-File -FilePath $env:GITHUB_STEP_SUMMARY -Append -Encoding utf8
}
