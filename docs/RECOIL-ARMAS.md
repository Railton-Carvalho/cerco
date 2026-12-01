# Perfis de peso e coice das armas — CERCO

Fonte única: `public/shared.js` → `S.PERFIS_RECOIL_ARMA` + `S.perfilRecoil()` + `S.mulRecoil()`.

Consumidores:
- `public/js/personagem.js` — ombro, braço, tronco (mola aditiva pós-mixer)
- `public/js/itens3d.js` — recuo/pitch/vibração do modelo 3D da arma
- `public/js/jogo3d.js` — subida de mira, câmera, viewmodel 1ª pessoa, abertura da retícula
- `public/js/modelos3d.js` — fallback procedural (boneco sem glTF)

---

## Como o perfil é resolvido

```
S.perfilRecoil(arma, id)
  1. categoria (arma.cat) → base
  2. se existir override pelo id → Object.assign(base, override)
  3. senão → só a base
```

**Atenção:** se o `id` da arma for igual à categoria (ex.: `metralhadora`), não pode existir chave duplicada no objeto — a segunda apaga a base. Nesse caso os valores finais ficam na própria categoria.

### Subida da mira (padrão FPS) — independente do `coice`

Em CS/CoD/BF a mira sobe por **offset de câmera por tiro**, não pelo punch visual. Aqui:

| Campo | Função |
|---|---|
| `miraSobe` | radianos de pitch **por tiro** (acumula na rajada) |
| `miraLado` | radianos de yaw por tiro |
| `spraySobe` / `sprayLado` | rampa: primeiros tiros sobem; após ~4–6 cresce a lateral |
| `sprayReset` | segundos sem atirar para zerar o índice de spray |
| `coice` / `camPunch` | só punch visual (VM, tremor, retícula) |

```js
S.mulRecoil(coice) = 0.82 + min(0.55, coice × 5.5)
S.RECOIL_ESCALA = { cam: 1.0, osso: 0.55, arma: 0.5, vm: 0.55, tremor: 0.55 }
```

| Classe | miraSobe (aprox.) |
|---|---|
| SMG | ~0.7–0.8°/tiro |
| Fuzil | ~1.1°/tiro |
| Metralhadora | ~1.6°/tiro (mais sustentado) |
| Pistola | ~1.3°/tiro |
| Doze | ~4–4.5°/tiro |
| Sniper | ~4.5–5.5°/tiro |

ADS / agachado: `fatorMira` / `fatorAgachado` reduzem `miraSobe` e `miraLado`.

---

## Campos do perfil

| Campo | O que controla |
|---|---|
| `coiceTraseiro` | Impulso para trás (ombro, arma, VM) |
| `coiceCima` | Impulso vertical (braço / cano) |
| `coiceLateral` | Variação esquerda/direita |
| `tremorRajada` | Oscilação contínua em fogo automático |
| `velocidadeRecuperacao` | Volta do braço/arma/mira (maior = mais rápido) |
| `fatorAgachado` / `fatorMira` | Redução ao agachar / ADS |
| `stiff` / `damp` / `decay` | Mola do braço |
| `pesoAnim` / `clip` | Peso e timeScale do clip de tiro |
| `camPunch` | Escala geral do kick de câmera |
| `camPitch` / `camYaw` | Subida vertical / desvio lateral da mira |
| `tremorCam` | Tremor de tela |
| `vmPunch` / `vmKickV` | Punch do viewmodel 1P |
| `abertura` | Abertura da retícula |

Regra tática: em automáticas, **`camPitch` ≥ `camYaw`** (subida legível). Tremor de braço fica em `tremorRajada`, não no yaw da câmera.

---

## Categorias (base)

### Doze — seco, alto, recuperação no bombeamento

| Campo | Valor |
|---|---:|
| coiceTraseiro / cima / lateral | 1.10 / 1.35 / 0.24 |
| tremorRajada / recup | 0.15 / **0.68** |
| fatorAgachado / fatorMira | 0.75 / 0.62 |
| stiff / damp | 48 / 8.2 |
| camPitch / camYaw | **2.55** / 0.55 |
| vmPunch / abertura | 26 / 210 |

### Metralhadora — peso no braço + subida firme

| Campo | Valor |
|---|---:|
| coiceTraseiro / cima / lateral | 0.42 / **0.78** / **0.62** |
| tremorRajada / recup | **1.12** / 1.25 |
| camPitch / camYaw | **1.20** / **0.90** (antes 0.50 / 2.65) |
| stiff / damp | 160 / 18 |

### Fuzil — subida progressiva controlável

| Campo | Valor |
|---|---:|
| coiceTraseiro / cima / lateral | 0.50 / 0.92 / 0.32 |
| tremorRajada / recup | 0.40 / 1.08 |
| camPitch / camYaw | 1.20 / 0.48 |

### SMG — ágil; pitch ≥ yaw

| Campo | Valor |
|---|---:|
| coiceTraseiro / cima / lateral | 0.36 / 0.62 / 0.42 |
| tremorRajada / recup | 0.72 / 1.42 |
| camPitch / camYaw | **0.95** / **0.72** (antes 0.48 / 2.0) |

### Pistola — punch curto

| Campo | Valor |
|---|---:|
| coiceTraseiro / cima / lateral | 0.58 / 0.88 / 0.22 |
| tremorRajada / recup | 0.12 / 1.28 |
| camPitch / camYaw | 1.25 / 0.42 |

### Sniper — tranco forte, re-enquadramento ok

| Campo | Valor |
|---|---:|
| coiceTraseiro / cima / lateral | 1.15 / 1.35 / 0.18 |
| tremorRajada / recup | 0.06 / **0.78** (antes 0.42) |
| camPitch / camYaw | 2.20 / 0.42 |
| stiff / damp | 42 / 8.0 |

---

## Overrides por arma (id)

| Id | Destaque |
|---|---|
| `escopeta` | Kick máximo da doze (camPitch 2.75) |
| `escopetaAuto` | Menos pancada, recup 0.82 |
| `revolver` | Mais pesado que a 9mm |
| `pistolaAuto` | Leve tremor de rajada |
| `sniperPesada` | Mais forte; recup **0.62** (não 0.35) |
| `fuzilTatico` | Rajada de 3 mais estável |
| `dourada` | Sobe menos, recupera mais |
| `smgTatica` | **Override** — mais estável que a SMG (pitch 0.82, yaw 0.55, lateral 0.32) |

Sem override (só categoria): `pistola`, `smg`, `rifle`, `sniper`, `metralhadora`.

---

## `coice` em `S.ARMAS`

| Arma | cat | coice | pesada |
|---|---|---:|---|
| pistola | pistola | 0.035 | — |
| revolver | pistola | 0.080 | — |
| pistolaAuto | pistola | 0.020 | — |
| smg | smg | 0.016 | — |
| smgTatica | smg | 0.015 | — |
| escopeta | doze | 0.110 | — |
| escopetaAuto | doze | 0.080 | — |
| rifle | fuzil | 0.024 | — |
| fuzilTatico | fuzil | 0.020 | — |
| sniper | sniper | 0.120 | — |
| sniperPesada | sniper | 0.160 | — |
| metralhadora | metralhadora | 0.024 | sim |
| dourada | fuzil | 0.020 | — |

Raridade: `S.statsArma` reduz `coice` (lendário chuta um pouco menos).

---

## Onde mexer

1. **Sensação por tipo** → categoria em `S.PERFIS_RECOIL_ARMA`
2. **Ajuste fino de uma arma** → override pelo `id` (nunca com o mesmo nome da categoria)
3. **Escala global leve** → `S.mulRecoil` / `coice` em `S.ARMAS`
4. **Não** voltar a `×1.6`/`×14` nem `camYaw` >> `camPitch` em automáticas
