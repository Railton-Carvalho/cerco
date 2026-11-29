# Publicar o CERCO no Render (grátis)

O Render dá um endereço fixo `https://cerco-xxxx.onrender.com` para mandar aos amigos, sem precisar deixar
nenhum PC ligado. Ele atualiza sozinho a cada merge na `main`.

## Uma vez só

1. Crie uma conta em <https://render.com> (dá para entrar com o GitHub). Se ele pedir cartão, é só para verificação: o plano Free não cobra.
2. No painel: **New → Blueprint**.
3. Conecte o GitHub e escolha o repositório do jogo (`viniciusguilhon-gm/cerco`, ou o seu fork, se o
   Render não tiver acesso ao original).
4. O Render lê o `render.yaml` e mostra o serviço **cerco** (plano Free, região Virginia). Clique em **Apply**.
5. Espere o primeiro deploy terminar (uns 3 a 5 minutos: ele baixa os modelos e instala o Rapier).
6. O endereço aparece no topo da página do serviço. É esse link que vai para os amigos.

## Como ele se comporta no plano grátis

| O quê | Como fica |
|---|---|
| Dorme | Depois de **15 min sem ninguém** (nem página aberta, nem jogador conectado) |
| Acordar | O primeiro que abrir o link espera **~1 minuto** (a página carrega quando ele acordar) |
| Durante a partida | Não dorme: o jogo manda sinal a cada 15 s enquanto alguém está conectado |
| Progresso | **Some** quando ele dorme, reinicia ou atualiza: nível, XP, missões e mundos salvos voltam do zero |
| Força | 0,1 CPU e 512 MB: bom para um grupo pequeno de amigos. Muita gente ao mesmo tempo pode dar engasgo |
| Ping | Servidor nos EUA (Virginia): ~120–180 ms do Brasil. O jogo prevê o seu movimento, mas tiro sente um pouco |
| Horas | 750 h grátis por mês por conta (dá para ficar no ar o mês todo; horas dormindo não contam) |

Dica: antes de chamar a turma, abra o link uns 2 minutos antes para ele já estar acordado.

## Se precisar de mais

- Guardar o progresso de verdade e ter ping baixo: uma VM grátis da Oracle Cloud em São Paulo (dá mais
  trabalho para montar) ou o plano pago do Render com disco.
- Jogar só entre amigos com o PC de alguém ligado: o `JOGAR.bat` continua gerando o link do Cloudflare.
