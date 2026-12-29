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
