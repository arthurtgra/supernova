# Decisões

## Fases 0 e 1 (2026-12-29)

Feitas em sequência, sem a pausa entre elas, a pedido do usuário.

### Regras
- **Além do limite** significa que a borda da partícula passou do limite, não o centro.
- **Lançamento durante o intervalo de 350 ms** fica guardado e sai assim que possível. Vale o último pedido.
- **Partícula criada por fusão** cresce por 250 ms até o raio final e só então pode se fundir. Evita empurrões bruscos e deixa a cadeia visível.
- Pontos e combo ficam para a Fase 2; salvamento (`save`/`load`), para a Fase 5.

### Física
- Impulsos sem quique mais correção de posição, 8 iterações por passo.
- Atrito estático entre partículas encostadas: sem ele, a pilha escorria por dezenas de segundos.
- Repouso: ninguém se move mais que 0,004 em 300 ms. Sem lançamento nem fusão por 5 s, repousa à força, para o laço sempre parar.
- Medido em 60 partidas ao acaso, esperando repousar entre lançamentos: repouso em 1,5 s na mediana e 4,8 s no percentil 95; pior sobreposição de 1% do menor raio; 106 lançamentos por partida na mediana.

### Desenho
- O PixiJS mantém um `requestAnimationFrame` próprio (`Ticker.system`) mesmo sem desenhar. Ele é parado e atualizado pelo nosso laço.
- **Ritmo dos quadros:** desenha a cada N atualizações da tela, com N fixo. Um limite exato de 60 alternava quadros curtos e longos em telas de 90 e 144 Hz, o que parecia engasgo. Resultado: 60 Hz em 60, 90 em 90, 120 em 60 e 144 em 72. Passa um pouco do limite do plano em troca de fluidez.
- **Interpolação:** o Rust entrega a posição entre os dois últimos passos, então o movimento não depende da taxa de quadros. Não altera a simulação.
- **Lançamento** parte com velocidade 1,4 em vez de parado, para responder na hora ao toque.
- **Fusão orgânica**, adiantada da Fase 4 a pedido do usuário: duas gotas unidas por um pescoço, em um shader. A duração segue o crescimento definido no Rust.

### Build
- `opt-level` 3 contra `"s"`, com 60 corpos, no PC de desenvolvimento (Node):

  | | `.wasm` | gzip | `advance` p95 |
  |---|---|---|---|
  | 3 | 39.004 B | 17.021 B | 0,05 ms |
  | s | 35.918 B | 16.173 B | 0,04 ms |

  Diferença de tempo dentro do ruído e menos de 1 KB no download. Fica o 3; reavaliar com a medição no celular.
- Dependências de desenvolvimento além do plano: `binaryen` (fornece o `wasm-opt`) e `@types/node` (tipos dos testes).

### Pendente
- `advance` no celular de teste: abrir `?debug=1`, tocar em "60 corpos" e ler `wasm p95` (meta: 2 ms).

## Fase 2 (2026-12-29)

### Regras
- **Combo:** a primeira fusão vale x1 e cada uma a menos de 800 ms da anterior soma 1, até x5.
- **Ouro:** vale o dobro se qualquer uma das duas partículas estava encostada nele. Multiplica junto com o combo.
- **Ouro e urânio entram** caindo da órbita de lançamento, em ângulo sorteado.
- **Urânio:** a contagem baixa a cada lançamento. Ao zerar, evolui os dois vizinhos elegíveis mais próximos, que dão os pontos do elemento criado, sem combo nem ouro.
- **Supernova** zera a contagem de derrota e dá 1 s de tolerância a quem sobrou. Sem isso, a virada no último instante falharia. Os pontos dela não usam o combo.
- **Era 4 em diante, provisório até a Fase 4:** ouro e urânio juntos, com as chances de lançamento do plano.

### Apresentação
- Com 3 ferros, eles ganham borda branca fixa. Pulsar manteria o laço acordado, o que o plano proíbe.
- Cartões não bloqueiam o jogo e ficam em `localStorage` como vistos. Além de ouro e urânio, há um no primeiro ferro e outro na primeira supernova disponível.
- A explosão é um anel simples. O efeito completo é da Fase 4.

### Para a Fase 3
- Um robô que mira em iguais e explode com 3 ferros chegou à era 322 em uma partida (uma semente só, sem amostra). A meta do plano é mediana de 2 a 4 supernovas: o jogo está fácil demais.

## Fase 3 (2026-12-29)

### Equilíbrio
Resultados em `docs/BALANCE.md`. Antes, o robô simples quase nunca perdia: mediana de 54 supernovas em 2.000 lançamentos (32 partidas).

- **Raios 10% maiores** que os do plano. Só com isso, a mediana do robô simples ainda era 9 e algumas partidas não acabavam. Com 20%, a mediana ia a 2, mas mais de 10% das partidas acabavam sem nenhuma supernova.
- **Ferros exigidos crescem:** 3 nas eras 1 e 2, 4 nas 3 e 4, 5 nas 5 e 6, e assim por diante. O começo continua acessível, e o aperto vem para quem vai longe. Com as duas mudanças, nenhuma das 3.000 partidas passou de 2.000 lançamentos.
- Esperar 2 ferros além do exigido rende mais pontos na mediana, com o mesmo número de supernovas: as duas estratégias são viáveis.
- Chances do lançador e pontuação ficaram como no plano.
- A partida do robô dura de 4 a 5 minutos, com um lançamento por segundo; o plano fala em 5 a 8. Robô não mede diversão: confirmar com pessoas.
- O contador "Ferro 2 de 4" fica no lugar do botão enquanto ele não aparece.

### Efeitos, adiantados da Fase 4 a pedido do usuário
- Faíscas na fusão (mais em elementos pesados e combos), rastro na queda, implosão e explosão na supernova, clarão, três ondas e tremor curto.
- Estoque fixo de 420 faíscas em uma chamada de desenho. Tudo termina: o laço continua dormindo em repouso.
- Com "menos movimento" ligado no aparelho: 30% das faíscas, sem rastro nem tremor, e clarão fraco.
- Ficam para a Fase 4: som, vibração, paletas e as regras das eras 4 a 6+.

## Protótipo: peças de grãos (`?graos=1`, 2026-12-29)

O usuário achou as faíscas falsas e sugeriu peças feitas de partículas, como no Powder Game. Fica atrás do endereço até ele comparar no celular; se aprovado, substitui discos, gotas e faíscas, que saem do código.

- **Regras e física iguais.** Os grãos ficam em `crates/grains`, leem corpos e eventos e não influenciam a partida.
- Cada grão é preso à peça por uma mola: miolo firme, para a letra continuar legível, e borda solta, que arrasta.
- **A matéria é real:** na fusão, os grãos das duas peças se misturam e o que não cabe na nova escapa. Na supernova, quem voa são os grãos das peças removidas, e eles batem nas que ficaram. Só os respingos de impacto são criados do nada.
- Grão e grão não colidem entre si: custaria caro e quase não se nota.
- Quadro calculado em Rust e enviado como uma textura única. Estoque fixo de 24.000 grãos. Tudo para em repouso.
- Os ícones de letra seguem a física, então vão um pouco à frente da nuvem na queda.
