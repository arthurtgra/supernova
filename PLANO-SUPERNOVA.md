# Supernova: plano de implementação

> Nome provisório. Plano para ser executado pelo Claude Code, uma fase por vez.

## Como trabalhar neste plano

- Execute **uma fase por vez**, na ordem. Ao terminar, rode os testes, confira os critérios de aceite, faça um commit e **pare** para eu testar no celular.
- Não adiante itens de fases futuras nem adicione dependências fora das listadas sem perguntar.
- Números de **regra** (tamanhos, gravidade, chances, pontos) ficam em `crates/core/src/config.rs`. Números de **aparência** (cores, faíscas, animações) ficam em `web/src/config.ts`. Nunca repita o mesmo número nos dois.
- Os números deste plano são **pontos de partida, ainda não testados**. A Fase 3 existe para ajustá-los.
- Se uma regra estiver ambígua, escolha a opção mais simples e registre em `DECISIONS.md`.
- Textos do jogo em português, reunidos em `web/src/strings.ts` para traduzir depois.

## 1. O jogo

**Em uma frase:** combine partículas iguais para fazer uma estrela crescer, exploda-a em supernova e veja o jogo mudar a cada nova era.

**Público e formato:** celular, em pé, uma mão, partidas de 5 a 8 minutos. Roda no navegador e, depois, na Play Store.

**Inspirações:** Atomas (fundir elementos) e Suika Game (física e espaço limitado). Não copiar nomes, arte, sons nem interface de nenhum dos dois.

**Pilares, em ordem de prioridade:**

1. **Combinar é gostoso.** Toda fusão tem resposta visual, sonora e tátil.
2. **O jogo evolui.** Quanto mais longe você chega, mais elementos, regras, cores e camadas de música aparecem.
3. **Leve.** Com o jogo parado, o celular descansa.

## 2. Regras

### Ciclo básico

1. A tela mostra a partícula atual e a próxima.
2. O jogador toca ou arrasta em volta da estrela para mirar. Uma linha mostra a trajetória. Ao soltar, a partícula cai em direção ao núcleo.
3. Duas partículas iguais que se encostam se fundem na seguinte. Fusões podem se encadear.
4. O próximo lançamento libera após 350 ms, sem esperar tudo parar.

### Cadeia de fusão

`Hidrogênio → Hélio → Carbono → Oxigênio → Silício → Ferro`

| Elemento | Símbolo | Raio* | Pontos ao ser criado |
|---|---|---|---|
| Hidrogênio | H | 0,070 | 0 |
| Hélio | He | 0,095 | 2 |
| Carbono | C | 0,125 | 5 |
| Oxigênio | O | 0,160 | 12 |
| Silício | Si | 0,200 | 30 |
| Ferro | Fe | 0,240 | 80 |

*Fração do raio do limite da estrela.

É uma simplificação da física real: cada par igual vira o próximo elemento.

**Combo:** cada fusão a menos de 800 ms da anterior aumenta o multiplicador: x1, x2, x3, até x5.

### Ferro e supernova: a decisão central

- Ferro **não se funde**. Ele ocupa espaço.
- Com **3 ou mais ferros**, aparece o botão **Supernova**.
- A explosão vale `ferros² × 100 × era`. Assim, na era 1, 3 ferros valem 900 e 5 valem 2.500.
- A explosão remove ferro, hidrogênio, hélio e elementos especiais. Carbono, oxigênio e silício ficam.
- Depois dela, começa a próxima era.

O jogador escolhe entre explodir cedo, com segurança, ou acumular ferro e arriscar a partida.

### Derrota

- A partida acaba se uma partícula ficar **2 segundos seguidos** além do limite.
- Partículas recém-lançadas têm 1 segundo de tolerância.
- O limite pulsa em vermelho durante a contagem.
- O botão Supernova continua funcionando nesse tempo: é a chance de uma virada no último instante.

## 3. Progressão

### Dentro da partida: eras

Cada supernova abre uma era. A regra nova é apresentada em um cartão de uma frase, só na primeira vez.

| Era | Nome | O que muda | Lançador (H / He / C) |
|---|---|---|---|
| 1 | Protoestrela | Regras básicas | 60 / 30 / 10 |
| 2 | Era do Ouro | Surge **Ouro** | 55 / 32 / 13 |
| 3 | Era Instável | Surge **Urânio** | 50 / 35 / 15 |
| 4 | Estrela Binária | Dois núcleos de gravidade | 45 / 37 / 18 |
| 5 | Buraco Negro | Um buraco negro orbita a estrela | 40 / 40 / 20 |
| 6+ | Cosmos | Sorteia duas regras das eras 2 a 5; o limite encolhe 2% por era, até 85% do original | 40 / 40 / 20 |

**Regras das eras.** Valem só na era indicada; na 6+, valem as sorteadas.

- **Ouro:** a era começa com um no campo. Não se funde. Fusões encostadas nele valem o dobro.
- **Urânio:** a era começa com um no campo, e outro surge a cada 12 lançamentos. Mostra uma contagem de 8 lançamentos. Ao zerar, some e evolui em um nível até 2 vizinhos encostados. Silício pode virar ferro; ferro e especiais não mudam.
- **Estrela Binária:** dois núcleos dentro do mesmo limite. Cada partícula cai para o mais próximo.
- **Buraco Negro:** avança um passo na órbita a cada lançamento e engole o que tocar, sem dar pontos. Serve para limpar ferro ou para perder uma peça boa. Não se move entre lançamentos.

**Evolução audiovisual:** cada era troca a paleta, enriquece o fundo e adiciona uma camada à música. A mudança tem que ser percebida em um segundo.

### Entre partidas: coleção

- **Tabela cósmica:** elementos e eras descobertos, cada um com uma curiosidade curta e verificada.
- **Recordes:** pontos, maior era, maior combo e maior número de ferros em uma supernova.
- **Paletas:** uma liberada na primeira vez que o jogador alcança cada era.
- Nada comprado ou desbloqueado dá vantagem na partida.

## 4. Visual, som e acessibilidade

- Fundo quase preto e partículas luminosas em cores vivas. Interface mínima.
- Cada elemento se distingue por **cor, tamanho e símbolo**, nunca só pela cor.
- **Fusão:** as duas partículas se puxam, há um clarão curto, a nova cresce com leve elasticidade e solta faíscas. Total de até 250 ms, sem travar o controle.
- **Supernova:** 200 ms de silêncio, implosão, clarão, onda de choque e a nova paleta se espalhando. Cerca de 1,5 s.
- **Som:** sintetizado com Web Audio. Combos sobem uma escala pentatônica.
- **Vibração:** curta na fusão e longa na supernova, quando o aparelho permitir.
- **Opções:** som, vibração e efeitos reduzidos. Respeitar `prefers-reduced-motion`. Efeitos reduzidos remove clarões de tela inteira e tremores.

## 5. Arquitetura

### Divisão

**Rust/WASM é o jogo. TypeScript é a casca.**

| Rust (WASM) | TypeScript |
|---|---|
| Física, colisão e repouso | Laço de quadros e desenho |
| Fusões, eras, pontos e derrota | Toque, menus e HUD |
| Sorteios e estado da partida | Som, vibração e salvamento no aparelho |
| Previsão da mira | Faíscas e efeitos visuais |

O TypeScript **nunca decide uma regra**. Ele envia entradas, lê o resultado e apresenta.

O desenho fica no TypeScript porque WASM não acessa a tela nem a GPU diretamente: no navegador, passa pelo JavaScript de qualquer forma. O brilho e as partículas são desenhados pela GPU, via WebGL.

### Tecnologias

- **Rust** estável, alvo `wasm32-unknown-unknown`, com `wasm-bindgen`
- `wasm-opt` no build de produção
- **TypeScript** em modo `strict`, Vite e Vitest
- **PixiJS** para desenho, com WebGL como padrão
- Web Audio, sem biblioteca de som
- `vite-plugin-pwa` a partir da Fase 5
- Capacitor somente na Fase 6

Use as versões estáveis atuais e confira a documentação delas antes de codar. A versão da ferramenta `wasm-bindgen` deve ser **idêntica** à da biblioteca no `Cargo.lock`. Fixe a versão do Rust em `rust-toolchain.toml`.

Sem motor de jogo (Bevy e similares), sem motor de física e sem threads: são dezenas de corpos, e isso aumentaria o download e a complexidade.

### Estrutura

```text
Cargo.toml              # workspace
rust-toolchain.toml
crates/
  core/                 # regras puras; não conhece navegador nem wasm-bindgen
    src/
      config.rs
      rng.rs            # aleatório com semente
      physics.rs
      fusion.rs
      eras.rs
      state.rs
      events.rs
  wasm/                 # ponte fina entre core e navegador
    src/lib.rs
  balance/              # robôs que jogam sozinhos, em Rust nativo
    src/main.rs
web/
  index.html
  src/
    bridge.ts           # único arquivo que conversa com o WASM
    render/
    audio/
    ui/
    config.ts
    strings.ts
    save.ts
    main.ts
```

### A ponte Rust e TypeScript

Cruzar a fronteira tem custo. Por isso:

- **Uma chamada de simulação por quadro:** `advance(dt_ms)`. O passo fixo roda inteiro dentro do Rust.
- **Dados em bloco:** o Rust mantém um buffer contíguo de `f32` com `id, tipo, x, y, raio, contador` de cada partícula. O TypeScript o lê direto da memória do WASM, sem JSON e sem criar um objeto por partícula.
- **Cuidado com a memória:** se a memória do WASM crescer, as visões antigas deixam de valer. Reserve a capacidade no início e recrie a visão quando `memory.buffer` mudar.
- **Eventos em bloco:** fusões, supernovas e mudanças de era vão para um buffer que o TypeScript lê uma vez por quadro. Som, vibração e efeitos só reagem a esses eventos.
- **Repouso:** `advance` informa se ainda há algo em movimento ou contagem ativa, para o laço saber quando parar.

API inicial, a ajustar conforme a necessidade:

```text
new(seed)                launch(angle)           supernova()
advance(dt_ms) -> ativo  preview(angle)          restart(seed)
bodies_ptr / bodies_len  events_ptr / events_len
save() -> bytes          load(bytes) -> ok ou erro
```

### Decisões importantes

- **Passo fixo:** simulação a 120 Hz, separada do desenho, com no máximo 5 passos por chamada.
- **Reprodutível:** mesma versão, semente e entradas nos mesmos passos produzem a mesma partida. Use `f32` e a biblioteca `libm` para seno e cosseno, para que Rust nativo e WASM deem o mesmo resultado.
- **Física própria:** círculos com gravidade radial, correção de posição, amortecimento e velocidade máxima.
- **Uma fusão por vez:** cada partícula participa de no máximo uma fusão por passo. Se houver várias opções, funde o par mais próximo; no empate, o de menor ID.
- **Sem `unsafe` em `core/`.** Entradas inválidas vindas do navegador não podem causar `panic`.
- **Salvamento:** o Rust converte a partida em bytes com número de versão, e o TypeScript guarda em `localStorage`, codificada em Base64 e com `try/catch`. Salvar ao ir para segundo plano. Dados inválidos começam uma partida nova.
- **Falha ao carregar o WASM:** mostrar mensagem clara e botão de tentar de novo, nunca uma tela preta.

### Build

- Perfil `release` com `lto = true`, `codegen-units = 1` e `panic = "abort"`. Comparar `opt-level` 3 e `"s"` e registrar tamanho e tempo em `DECISIONS.md`.
- Um comando para desenvolver (`npm run dev`), que recompila o Rust ao salvar, e um para produção (`npm run build`).
- O GitHub Actions instala Rust e o alvo WASM, roda `cargo test`, `cargo clippy`, Vitest e o build, e publica no GitHub Pages.

## 6. Desempenho: requisito, não polimento

1. **Parou, não desenha.** Sem partículas em movimento, animação ou toque, o laço de quadros para por completo. O próximo toque o religa.
2. Nada de animação infinita no fundo ou nos menus.
3. Limite de 60 quadros por segundo e densidade máxima de 2x.
4. Brilhos são **imagens prontas em um atlas**. Não usar `shadowBlur`, `backdrop-filter` ou desfoque em tempo real.
5. Não alocar memória por quadro no caminho normal, nem no Rust nem no TypeScript.
6. Limite de 300 faíscas simultâneas, ou 80 com efeitos reduzidos.
7. Em segundo plano, pausar simulação, desenho e áudio.
8. Meta para `advance`: até **2 ms por quadro**, no percentil 95, no celular de teste com 60 partículas.
9. Oferecer um **modo economia** com 30 quadros por segundo, densidade de 1,25x e menos faíscas.

Com `?debug=1`, mostrar: FPS, tempo do Rust/WASM, tempo de desenho no JavaScript, memória do WASM, número de corpos, chamadas de desenho e se o laço está dormindo.

## 7. Fases

### Fase 0: provar a ponte

Uma partícula que cai ao centro, calculada em Rust e desenhada pelo TypeScript, já publicada na internet.

**Aceite:**

- [ ] `npm run dev` funciona a partir de um clone limpo, com os passos no `README.md`
- [ ] A página publicada no GitHub Pages abre no celular
- [ ] Posições lidas direto da memória do WASM, sem JSON
- [ ] O laço para quando a partícula repousa
- [ ] Tamanho do `.wasm` comprimido registrado em `DECISIONS.md`

**Pare aqui** para eu abrir no celular.

### Fase 1: brinquedo jogável

Física, mira, lançamento, fusão até o ferro, derrota e reinício, com todas as regras em Rust. Formas simples, sem som.

**Aceite:**

- [ ] Jogável por toque e mouse em telas a partir de 360 x 640
- [ ] 60 partículas acomodam sem tremer, explodir ou se atravessar visivelmente
- [ ] O laço para até 2 segundos após tudo repousar
- [ ] Testes em Rust cobrem fusão, fusão em cadeia, ferro, derrota e repetição por semente
- [ ] Uma partida gravada termina igual em Rust nativo e em WASM
- [ ] `advance` medido no celular de teste e comparado com a meta

**Pare aqui.** Pergunta para o teste: *é gostoso combinar, mesmo sem efeitos?* Se não for, ajuste a física antes de continuar.

### Fase 2: supernova e eras 1 a 3

Botão, explosão, pontuação, combo, ouro, urânio e cartões de apresentação.

**Aceite:**

- [ ] A supernova remove e preserva exatamente os elementos definidos
- [ ] Dá para usá-la durante a contagem de derrota
- [ ] Testes cobrem a pontuação e as regras de ouro e urânio

### Fase 3: equilíbrio

Criar `crates/balance` com dois robôs, usando o mesmo `core/` do jogo. Por rodar em Rust nativo, sem navegador, dá para simular muitas partidas em pouco tempo: um joga ao acaso; o outro mira em iguais e prefere os lados mais baixos. Rodar 1.000 partidas de cada e salvar os resultados em `docs/BALANCE.md`.

**Metas iniciais:**

- [ ] Robô ao acaso: mediana de até 1 supernova
- [ ] Robô simples: mediana de 2 a 4 supernovas
- [ ] Nenhuma partida infinita em até 2.000 lançamentos
- [ ] Explodir sempre com 3 ferros e esperar por 5 são estratégias viáveis

Ajuste nesta ordem: raios, chances do lançador, ferros exigidos, pontuação. Robô não mede diversão; confirme com pessoas.

### Fase 4: eras 4 a 6+ e identidade

Estrela binária, buraco negro, Cosmos, paletas, efeitos, som, música e vibração.

**Aceite:**

- [ ] Cada era é reconhecível em uma captura de tela
- [ ] Todas as combinações da era 6+ funcionam sem travar a partida
- [ ] O laço continua parando em repouso, mesmo com música

### Fase 5: retenção e acabamento

Coleção, recordes, continuar partida, opções, tutorial de até 3 passos dentro da primeira partida e PWA offline.

**Aceite:**

- [ ] Uma pessoa nova faz a primeira fusão em até 15 segundos, sem ajuda
- [ ] Fechar e reabrir retoma a partida
- [ ] O `.wasm` está no cache do PWA, e o jogo funciona offline depois da primeira visita
- [ ] Download inicial de até 1 MB comprimido, incluindo o `.wasm`
- [ ] Em 15 minutos no celular de teste, mantém a fluidez e não esquenta de forma incômoda

### Fase 6: Android

Empacotar com Capacitor, tratar o botão voltar e as áreas seguras da tela, criar ícones e política de privacidade. Conferir as exigências **atuais** da Play Store antes de começar.

## 8. Fora da primeira versão

Multiplayer, contas, ranking online, anúncios, compras, eventos diários e editor.

## 9. Decisões minhas em aberto

Não bloqueiam as Fases 0 e 1:

- Nome final, após checar se está livre nas lojas
- Modelo de receita
- Idiomas no lançamento
- Celular oficial de teste

## 10. Primeiro comando para o Claude Code

```text
Leia PLANO-SUPERNOVA.md inteiro. Crie um CLAUDE.md curto com os comandos do
projeto, a separação entre Rust (regras) e TypeScript (apresentação), as regras da
ponte e as de desempenho. Depois, implemente somente a Fase 0. Se faltar Rust,
o alvo WASM ou outra ferramenta, me diga o que instalar. Rode os testes e o build, confira cada critério
de aceite e me diga quais você não conseguiu verificar. Faça o commit e pare
para eu testar no celular.
```
