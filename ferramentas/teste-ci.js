// npm test: confere a sintaxe de todo o código e roda todos os testes "ferramentas/teste-*.js".
// Usado na Action do GitHub em toda PR para a main (e antes de publicar no servidor).
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..');
let falhas = 0;

// 1) sintaxe
const arquivos = [];
for (const pasta of ['', 'public', 'public/js', 'ferramentas']) {
  const d = path.join(raiz, pasta);
  for (const f of fs.readdirSync(d)) if (f.endsWith('.js')) arquivos.push(path.join(d, f));
}
for (const f of arquivos) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
  catch (e) { falhas++; console.log('ERRO de sintaxe:', path.relative(raiz, f)); console.log(String(e.stderr).split('\n').slice(0, 4).join('\n')); }
}
console.log(`sintaxe: ${arquivos.length} arquivos conferidos`);

// 2) testes do servidor
const testes = fs.readdirSync(__dirname).filter(f => /^teste-.*\.js$/.test(f) && f !== 'teste-ci.js').sort();
for (const t of testes) {
  const ini = Date.now();
  const r = spawnSync(process.execPath, [path.join(__dirname, t)], { cwd: raiz, encoding: 'utf8', timeout: 5 * 60 * 1000 });
  const ok = r.status === 0 && !/^ERRO/m.test(r.stdout || '');
  if (!ok) falhas++;
  console.log(`\n=== ${t}: ${ok ? 'PASSOU' : 'FALHOU'} (${((Date.now() - ini) / 1000).toFixed(1)} s)`);
  const saida = ((r.stdout || '') + (r.stderr || '')).trim();
  if (saida) console.log(saida.split('\n').slice(-40).join('\n'));
  if (r.error) console.log('erro ao rodar:', r.error.message);
}
console.log(falhas ? `\n${falhas} problema(s) encontrado(s)` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
