# CERCO — Sites de assets grátis e leves

> Fontes CC0 (ou com licença clara) para modelos, texturas e sons no navegador.
> O jogo já usa Poly Haven (texturas/modelos realistas), Quaternius (carros Ultimate Cars + personagens) e Kenney (props, LOD de carros, sons) — ver [ESPECIFICACOES-TECNICAS.md](ESPECIFICACOES-TECNICAS.md) §5.

Prioridade ao baixar: **CC0**, formato **GLB/glTF**, texturas **1K**, áudio **OGG** curto.

O GDD pede visual mais realista (cidade, concreto, mata). Low-poly Kenney/Quaternius serve bem para protótipo e props distantes; para o look final, Poly Haven + ambientCG encaixam melhor.

---

## Modelos 3D (GLB / leves)

| Site | URL | Licença | Por que usar no CERCO |
|------|-----|---------|------------------------|
| **Kenney** | https://kenney.nl/assets | CC0 | Kits de cidade, carros, nature — GLB, textura compartilhada, muito leve (já em uso) |
| **Quaternius** | https://quaternius.com/ | CC0 (conferir packs novos) | Personagens/animados, natureza, armas — packs grandes e leves |
| **KayKit** | https://kaylousberg.itch.io/ | CC0 (packs free) | Props/ambiente low-poly em glTF |
| **Poly Pizza** | https://poly.pizza/ | CC0 ou CC-BY por modelo | Busca rápida de props avulsos em GLB |
| **tevy** | https://tevy.dev/models | CC0 | GLB já comprimidos com LOD (ótimo para web) |
| **Poly Haven Models** | https://polyhaven.com/models | CC0 | Modelos realistas em glTF — baixar versão menor / reduzir depois (já em uso) |

Agregadores (mesmo conteúdo, busca mais fácil):

- https://3dvalley.com/library
- https://hydecogames.com/pt-br/free-art/
- https://vibeassets.io/

---

## Texturas e HDRI (realistas, leves)

| Site | URL | Licença | Dica de peso |
|------|-----|---------|--------------|
| **Poly Haven** | https://polyhaven.com/ | CC0 | Baixar **1K** (máx. 2K em props de close) — já em uso |
| **ambientCG** | https://ambientcg.com/ | CC0 | Maior variedade PBR (tijolo, asfalto, metal, grama) |
| **cgbookcase** | https://www.cgbookcase.com/ | CC0 | Materiais PBR menores e bons |

Ideal para chão, paredes, estrada e céu do mapa urbano.

---

## Sons e UI

| Site | URL | Licença | Formato |
|------|-----|---------|---------|
| **Kenney Audio** | https://kenney.nl/assets?q=audio | CC0 | OGG pequenos (UI, impacto, interface) — já em uso |
| **OpenGameArt** | https://opengameart.org/ | Varia — filtrar CC0 | Packs de SFX (incl. Kenney) |
| **Freesound** | https://freesound.org/ | CC0 / CC-BY | Conferir licença por arquivo; preferir OGG curto |

---

## O que evitar

- **Sketchfab “free”**: muitas licenças CC-BY ou “download only”; ler cada uma.
- **Unity Asset Store “free”**: termos da Unity; nem sempre dá para usar fora da Unity.
- Texturas **4K/8K** e HDRI **8K+**: pesam demais no navegador — sempre 1K–2K.
- Modelos com muitas texturas separadas: preferir atlas / 1 textura por kit (estilo Kenney).

---

## Como manter leve no CERCO

1. Preferir **GLB** único — carregado em `public/js/mundo3d.js` e `public/js/modelos3d.js`.
2. Texturas: **JPG 1K** em `public/texturas/`.
3. Sons: **OGG** em `public/sons/` (ver `public/js/audio.js`).
4. Antes de integrar: checar triângulos (alvo típico web: &lt;3k–10k por prop) e tamanho do arquivo (&lt;100–300 KB quando possível).

Pastas de destino:

| Tipo | Pasta |
|------|--------|
| Modelos low-poly / kits | `public/modelos/` (cars, commercial, roads, suburban…) |
| Modelos realistas | `public/modelos/real/` |
| Personagens | `public/modelos/personagens/` |
| Texturas PBR | `public/texturas/<id>/` |
| Sons | `public/sons/` |

---

## Prioridade prática

1. **Texturas de cidade/mata** → Poly Haven + ambientCG (1K).
2. **Carros jogáveis** → Quaternius Ultimate Cars (`public/modelos/cars/quaternius/`); Kenney Car Kit como LOD/van.
3. **SFX UI/tiros/passos extras** → Kenney Audio + OpenGameArt CC0.
4. **Modelo avulso que falta** → Poly Pizza (filtrar CC0) ou tevy (já otimizado).

Após baixar algo novo, atualizar a tabela de origens em [ESPECIFICACOES-TECNICAS.md](ESPECIFICACOES-TECNICAS.md) §5 e os créditos em `COMO-JOGAR.md`.

---

## Já integrado no CERCO

- **Texturas novas (1K)**: `metal_plate`, `corrugated_iron`, `concrete_pavement` (+ `brown_mud_leaves_01` no chão).
- **Props Poly Haven no mapa**: hidrante, arbustos, caixa de madeira, galão, caixa médica, banco modular (além de banco/barril/carro coberto).
- **Sons UI**: `public/sons/ui/` (Kenney Interface Sounds) para clique, troca, item, nível, tablet, mira, sem bala.
- **Sons de tiro**: `public/sons/tiros/*.ogg` (Free Firearm Sound Library, CC0) ligados aos `tiro_*`.
- **Bonecos táticos** (SWAT e soldado, Quaternius CC0): testados e removidos — esqueleto diferente entortava o corpo e o modelo trazia armas embutidas. O jogo usa só o boneco base.
- **Colete 3D**: `armadura_metal.glb` (Quaternius) preso no tronco quando o colete está equipado.
