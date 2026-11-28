# Liga o servidor do CERCO (chamado pela tarefa agendada "CERCO Servidor" do Windows).
# Usa os dados salvos da pasta de sempre e grava o que o servidor escreve em servidor.log (o link novo aparece lá).
param(
  [string]$Pasta = (Split-Path -Parent $PSScriptRoot),
  [string]$Dados = 'C:\ESTUDIO-VIDEOS\JOGOS\cerco\dados'
)
$env:CERCO_DADOS = $Dados
Remove-Item Env:PORTA -ErrorAction SilentlyContinue
Set-Location $Pasta
& node server.js *> (Join-Path $Pasta 'servidor.log')
