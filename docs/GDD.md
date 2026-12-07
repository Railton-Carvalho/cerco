# CERCO: Guerra de Quadrilhas — GDD (Game Design Document)

> Versão: 28/11/2026 · Gênero: tiro em 3ª pessoa multiplayer por times, com farm e roubo
> Plataforma: navegador (PC) · Jogadores: 2×2 a 4×4 (bots completam os times)
> Especificações técnicas e motor gráfico: ver [ESPECIFICACOES-TECNICAS.md](ESPECIFICACOES-TECNICAS.md)
> Sites de assets grátis e leves: ver [ASSETS-GRATIS.md](ASSETS-GRATIS.md)

---

## 1. Conceito

Duas quadrilhas, os **Tubarões** 🦈 e os **Escorpiões** 🦂, disputam uma cidade.
Cada time tem uma base fortificada com **cofre**. Ganha quem juntar primeiro a **meta de dinheiro** no cofre
($5.000, $10.000 ou $20.000).
O dinheiro vem de farm, de assaltos, de eventos, do desmanche de carros e de **roubar o cofre do outro time**.

**Pitch:** "RP de crime de cidade grande + tiroteio rápido de battle royale, jogado com os amigos pelo link."

### Pilares
1. **Tiroteio que responde**: segurar o botão e atirar, mira que gruda no corpo, compensação de ping.
2. **Sempre algo para fazer**: caixas espalhadas, eventos no mapa, assaltos, missões do dia.
3. **Risco e recompensa**: dinheiro na mão deixa você lento e vira prêmio para o inimigo; só conta quando
   vai para o cofre.
4. **Jogar com os amigos sem complicação**: um link, abre no navegador, entra.

### Público
Grupos de amigos (Discord) de 15 a 30 anos que jogam Free Fire, Fortnite e GTA RP.

---

## 2. Direção de arte

- **Realista com cara de jogo de tiro**: cores naturais (sem saturação de desenho animado), contraste de
  cinema, sombra levemente fria e luz quente, névoa de distância.
- Mapa com **mata fechada, capim alto 3D, morros grandes**, cidade de concreto, tijolo e reboco gasto.
- Personagens realistas com roupas personalizáveis (vestiário).
- **Lobby** no estilo hangar: menu à esquerda, vitrine de arma, personagem no centro, botão de jogar
  embaixo à direita.
- Interface: HUD limpo, cores de raridade nas armas (cinza, verde, azul, roxo, dourado).
- Novos assets: preferir CC0 leves (texturas 1K, GLB, OGG) — lista em [ASSETS-GRATIS.md](ASSETS-GRATIS.md).

---

## 3. Mapa (240 × 144 m — grade 200 × 120)

```
 ┌─────────────────────────── estrada do lago (rota norte) ───────────────────────────┐
 │  morro     bosque          ⛽ POSTO (eixo central)          bosque           morro │
 │ ┌──────┐  armazéns   ┌──────────── CIDADE (3 rotas) ────────────┐  armazéns ┌──────┐│
 │ │BASE  │  bairros    │  ⛲ PRAÇA CENTRAL (drops / loot raro)     │  bairros  │ BASE ││
 │ │🦈    │══ rota ═══►│  🏦 BANCO CENTRAL (adjacente à praça)     │◄═ rota ══│  🦂  ││
 │ │oeste │  transição  │  🔧 DESMANCHE (rota sul / zona industrial)│ transição│leste ││
 │ └──────┘  casas      └──────────────────────────────────────────┘  casas   └──────┘│
 │  casebres   morros              lago / mata                    morros   casebres  │
 └──────────── FERROVIA + ESTAÇÃO CAREMA (trem de carga larga loot na plataforma) ────┘
```

- **Espelhado**: o lado dos Escorpiões é o espelho exato do lado dos Tubarões (distâncias idênticas).
- **Bases** nos extremos Oeste/Leste: muro, portões, garagem, sala do cofre, loja, baú, **cela**. Sem linha de visão direta entre portões (banco + quarteirões no meio).
- **3 rotas**: Norte (Posto), Centro (Praça + Banco), Sul (Desmanche) — todas equidistantes das bases.
- **Praça Central**: zona aberta de disputa; Pacote Aéreo e Caixa Lendária caem ~65% aqui.
- **Banco** adjacente à praça (evento de assalto).
- Casebres no campo, armazéns/galpões de transição perto das bases.
- **Ferrovia e Estação Carema** no vale sul (o trem de carga para na estação, dois ferroviários descem com as bolsas de loot e revidam se forem atacados); lago na região norte; malha viária contínua (anel + avenidas).
- Morros nas bordas/flancos (snipers) e morrinhos baixos na praça.
- Árvores em **manchas de mata** e soltas no campo (copa não segura bala, só o tronco).

---

## 3.1 Modo treino (🎯 tiro livre)
Escolhido ao criar o mundo (Modo → "Treino livre") ou nas regras do mundo:
- sem preparação: dá para sair da base na hora;
- todas as 13 armas (lendárias), colete, capacete e mochila nível 3, granadas, C4, cura, material e $99.999;
- **munição infinita** (o pente não acaba);
- renasce em 1,5 s com tudo de novo;
- carro volta em 5 s depois de explodir e a gasolina não acaba;
- os bots viram **bonecos de treino**: andam de um lado para o outro e não atiram;
- a guerra não termina.

## 4. Ciclo de uma partida

1. **Preparação (45 s)**: bases fechadas; abrir caixas, comprar na loja (L), fortificar a base (B).
2. **Guerra**: farm, eventos, tiroteios, roubos, desmanche, prisões.
3. **Fim**: um cofre chega na meta (ou acaba o tempo, se configurado). Placar, XP, vitória; o mundo vai
   para a **próxima guerra** (cofres, construções e territórios zerados).

**A cada partida nova a mochila de todos começa do zero**: pistola, munição, 2 bandagens e $100.

---

## 5. Combate

### 5.1 Tiro
- **Segurar o botão atira sem parar** (todas as armas; a semi-automática respeita a cadência).
- Precisão: o 1º tiro depois de uma pausa sai bem preciso; andar abre pouco a mira; no ar abre bastante;
  agachado e mirando fecham.
- **Mira que gruda no corpo** (assistência), em todas as armas, **menos sniper**. Puxar para cima vai
  para a cabeça.
- Tiro na cabeça dá mais dano (capacete reduz).
- **Compensação de ping**: acertou na sua tela, acertou no servidor.

### 5.2 Vida, queda e prisão
- 200 de vida. Colete e capacete absorvem parte do dano até quebrarem.
- Ao zerar a vida, você fica **caído** e **rasteja** esperando socorro (sangra por 10 s).
  - Um aliado **levanta** você (segurando E).
  - Um inimigo pode **finalizar** com tiros ou **render** você: algemado (pega metade da sua mochila).
- Rendido, o inimigo leva você pelo braço (ou de carro) até a **cela** da base dele. Na cela você
  **anda lá dentro** até cumprir a pena (3, 5 ou 10 min) ou até seu time **abrir a grade** (6 s).

### 5.3 Armas (13)

| Arma | Categoria | Dano | Tiros/s | Alcance (m) | Pente | Munição |
|---|---|---|---|---|---|---|
| Pistola 9mm | pistola | 24 | 4,2 | 30 | 12 | pistola |
| Revólver .357 | pistola | 46 | 1,8 | 36 | 6 | pistola |
| Pistola Automática | pistola | 16 | 12,5 | 24 | 20 | pistola |
| Submetralhadora | SMG | 15 | 13,3 | 27 | 30 | SMG |
| Submetralhadora Tática | SMG | 18 | 11,8 | 31,5 | 35 | SMG |
| Doze de Bomba | doze | 13 × 8 chumbos | 1,2 | 13,5 | 6 | cartucho 12 |
| Doze Automática | doze | 10 × 8 chumbos | 3,3 | 11,4 | 8 | cartucho 12 |
| Fuzil de Assalto | fuzil | 27 | 8,7 | 45 | 30 | fuzil |
| Fuzil Tático | fuzil | 31 (rajada de 3) | 2,8 rajadas | 54 | 30 | fuzil |
| Sniper de Ferrolho | sniper | 90 | 0,8 | 90 | 5 | sniper |
| Sniper Pesada | sniper | 125 | 0,5 | 108 | 4 | sniper |
| Metralhadora | metralhadora | 23 | 11,1 | 42 | 100 | metralhadora (deixa mais lento) |
| **Fuzil Dourado** | fuzil (só no pacote aéreo) | 43,6 | 10 | 56 | 58 | fuzil |

(Valores da raridade Comum. Raridades melhores aumentam dano, pente e alcance.)

**Raridades**: Comum (cinza) · Incomum (verde) · Raro (azul) · Épico (roxo) · Lendário (dourado).
Quanto mais longe da sua base, mais alto e fora da cidade, mais rara a caixa.

### 5.4 Itens

| Item | Uso |
|---|---|
| Bandagem / Kit médico | cura (kit cura mais e demora mais) |
| **Colete** (nível 1–3) | absorve 40% / 55% / 70% do dano no corpo |
| **Capacete** (nível 1–3) | reduz o dano na cabeça |
| **Mochila** (nível 1–3) | +4 / +8 / +12 espaços |
| Placa de proteção | recarrega o colete |
| Adrenalina | 12 s mais rápido (×1,25) e curando 20 de vida |
| Granada | estoura em 2,6 s, raio 5,25 m, dano 115; arco de mira mostra onde cai |
| Granada de fumaça | nuvem de 15 s que bloqueia a visão (e a mira dos bots) |
| C4 | explosivo forte para muros e cofres |
| Material | para construir |
| Kit de reparo / Galão | conserta carro / abastece |

**Equipar sozinho**: colete, capacete e mochila vestem sozinhos ao pegar. Um nível maior **substitui** o
que está no corpo; um igual ou menor só troca se o seu estiver mais gasto (senão vai para a mochila).

### 5.5 Classes
| Classe | Libera | Vantagem |
|---|---|---|
| 🎯 Atirador | nível 1 | +12% de dano e mais munição no início |
| 🔧 Engenheiro | nível 1 | constrói pela metade do preço, paredes 50% mais fortes, conserta carro mais rápido |
| ➕ Médico | nível 2 | cura mais rápido, regenera e cura aliados perto |
| 💰 Assaltante | nível 4 | rouba 2× mais rápido, carrega mais dinheiro e corre mais |

### 5.6 Movimento
Andar, **correr sem limite de fôlego**, agachar, pular, nadar, dirigir.
Dinheiro na mão pesa: até 25% mais lento.

---

## 6. Economia e farm

| Fonte | Como funciona |
|---|---|
| **Caixas** | 64 caixas sorteadas pelo mapa todo a cada partida, longe umas das outras (~16 m). Aberta, volta em outro lugar 50 s depois. Dá arma, equipamento, dinheiro, munição, cura, granada… |
| **Assaltos** | farmácias (uma de cada lado): segurar E, ganha dinheiro, dispara alarme |
| **Oficina** (melhoria) | renda automática para o cofre |
| **Desmanche** | leva o carro da **base inimiga** até o desmanche: 30 s e **+$1.000 no cofre**. Os donos podem interromper e recuperar o carro |
| **Territórios** | dominar Posto e Desmanche dá bônus ao time |
| **Roubar o cofre** inimigo | entrar na base e segurar E no cofre |
| **Recompensa** | quem mata muito vira "cabeça a prêmio": quem derrubar ganha o valor |
| **Matar** | quem morre deixa 70% do dinheiro da mão num saco no chão |

**Regra de ouro**: dinheiro só está seguro quando é **depositado no cofre**.

### Loja da base (L)
Armas por nível de conta (pistola automática $380 até sniper pesada $1.700), munição, cura, colete e
capacete níveis 1–2, mochilas, granadas, C4, material, reparo, galão.

### Melhorias da base
| Melhoria | Preços |
|---|---|
| 🏭 Oficina | $800 / $1.600 / $3.000 |
| 📦 Baú maior | $1.000 / $2.000 |
| 🧱 Muros reforçados | $900 / $1.800 |
| 🚨 Alarme da base | $600 |

---

## 7. Eventos no mapa

| Evento | 1ª vez | Repete | O que é |
|---|---|---|---|
| 🚚 Carro-forte | 1:40 | 4 min | passa pela avenida; explodir para pegar o dinheiro |
| ⭐ Caixa lendária | 2:30 | 4 min | aparece num ponto do mapa; abrir demora 10 s e faz barulho |
| 📦 Pacote aéreo | 3:20 | 5 min | cai de paraquedas em lugar sorteado: Fuzil Dourado + colete e capacete nível 3 + $300 |
| 🚛 Carga | 3:50 | 5 min | pegar e levar até o cofre da sua base |
| 🏦 Assalto ao banco | 4:50 | 6 min | os dois times disputam o cofre do banco no centro |

---

## 8. Construção (B)
Paredes, rampas, sacos de areia e portas pagos com material. Construções podem ser destruídas a tiro e
explosão. Ficam salvas no mundo até a guerra acabar.

---

## 9. Bots
Completam os times. Cada bot tem um papel (ladrão, coletor, guarda, território), anda por caminhos do mapa,
abre caixas, compra na loja, reage ao ver inimigo (0,4 s) e erra um pouco de propósito.

---

## 10. Progressão do jogador
- **Conta pelo apelido** + ID de 4 dígitos; amigos por ID.
- **Nível e XP** (abates, caixas, assaltos, vitórias); o nível libera classes e itens da loja.
- **Missões do dia** (3 por dia).
- **Vestiário**: roupas, cabelo, barba, acessórios.
- **Carreira**: partidas, vitórias, abates.

---

## 11. Controles (PC)

| Tecla | Ação |
|---|---|
| WASD | andar · **Shift** correr · **Espaço** pular · **Ctrl** ou **C** agachar |
| Botão esquerdo (segurar) | atirar · com granada ou cura na mão: usa o item |
| Botão direito | mirar |
| R | recarregar · **H** curar |
| E (segurar) | interagir: abrir caixa, levantar aliado, render, roubar, desmanche, baú |
| F | entrar/sair do carro · **G** buzina |
| 1–6 | trocar item da mão |
| Tab | mochila (inventário) |
| L | loja (na base) · **B** construir · **Q** troca a peça da obra |
| V | câmera 1ª/3ª pessoa · **M** mapa · **X** placar |
| P | muda a qualidade gráfica |

(Todas as teclas podem ser trocadas em ⚙ Configurações.)

---

## 12. Como jogar com os amigos
O anfitrião dá 2 cliques no `JOGAR.bat`. O servidor gera um link `https://…trycloudflare.com` e já
copia. Os amigos abrem o link no navegador, criam a conta pelo apelido e entram no mundo pelo código.

---

## 13. Roteiro (próximos passos)

| Situação | Item |
|---|---|
| ✅ Pronto | armas e raridades, farm completo, desmanche, cela, lag compensation, segurar para atirar, sem fôlego, mira que gruda, caixas espalhadas, mochila zerada por partida, equipar sozinho, granada com arco |
| 🟡 Feito, falta pôr no ar | visual realista (cores, chão, céu, árvores de folhagem, capim alto, morros maiores) |
| ⏳ Pedido | casas mais altas com telhado, **prédios de dois andares**, bonecos mais lisos |
| 💤 Depois | pontes e viadutos, carros realistas de 4 portas, salvar progresso na nuvem (fora do PC do anfitrião) |
