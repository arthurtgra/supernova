# Supernova

Jogo de fusão de partículas para celular (nome provisório). Especificação completa: `PLANO-SUPERNOVA.md` — ler antes de implementar.

**Estado:** Fases 0 a 3 prontas, com regras refeitas a pedido do usuário (12 elementos, sem eras nem peças especiais; ver "Cadeia até o fim" em `DECISIONS.md`, que vale mais que o plano). Som, vibração, grãos e recorde adiantados das Fases 4 e 5. Som é sintetizado; falta música. As eras do plano (Estrela Binária, Buraco Negro, Cosmos) saíram com as regras novas: perguntar antes de retomar. Próximo passo só depois do aval do usuário.
Publicado em https://arthurtgra.github.io/supernova/ (`?debug=1` mostra o painel de desempenho).

## Forma de trabalho
- Uma fase por vez. Ao terminar: testes, critérios de aceite, commit e **parar** para o teste no celular.
- Não adiantar fases nem adicionar dependências fora do plano sem perguntar.
- Regra ambígua: escolher a opção mais simples e registrar em `DECISIONS.md`.

## Comandos
- `npm run dev`: desenvolvimento, recompila o Rust ao salvar
- `npm run build`: produção
- `npm test`: Rust e ponte (precisa do WASM gerado por `dev` ou `build:wasm`)
- `cargo clippy --all-targets -- -D warnings`, `cargo fmt`
- `cargo run --release --example feel -p supernova-core`: mede repouso e estabilidade da física
- `cargo run --release -p supernova-balance`: robôs jogam 1.000 partidas cada e regravam `docs/BALANCE.md`; rodar após mudar regra ou física (com `-- 100`, só mostra)
- `cargo run --release --example record -p supernova-core`: regrava `fixtures/replay.txt` após mudança **intencional** de regra ou física

## Rust é o jogo, TypeScript é a casca
- Física, fusões, eras, pontos, derrota, sorteios e mira ficam em `crates/core`, sem `unsafe` e sem conhecer o navegador.
- `crates/grains` é só aparência (grãos das peças): lê a partida, nunca a altera.
- O TypeScript nunca decide uma regra: envia entradas, lê o resultado e apresenta.
- Números de regra em `crates/core/src/config.rs`; de aparência em `web/src/config.ts`. Nunca repetir nos dois.
- Textos em português, em `web/src/strings.ts`.

## Ponte
- Só `web/src/bridge.ts` conversa com o WASM. Uma chamada `advance(dt_ms)` por quadro.
- Corpos e eventos em buffers contíguos lidos da memória do WASM, sem JSON.
- Recriar as visões quando `memory.buffer` mudar.
- Versão do `wasm-bindgen` CLI idêntica à do `Cargo.lock`.
- Entrada inválida do navegador não pode causar `panic`.

## Desempenho
- Parou, não desenha: sem movimento, animação ou toque, o laço de quadros para.
- Sem alocação por quadro, sem animação infinita, sem `shadowBlur`, `backdrop-filter` ou desfoque em tempo real.
- Máximo de 60 FPS e densidade 2x. Meta de `advance`: até 2 ms no percentil 95 com 60 partículas.
