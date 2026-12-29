# Supernova

Jogo de fusão de partículas para celular (nome provisório). Especificação completa: `PLANO-SUPERNOVA.md` — ler antes de implementar.

**Estado:** só a estrutura inicial. Próximo passo: Fase 0 (provar a ponte Rust/TypeScript).

## Forma de trabalho
- Uma fase por vez. Ao terminar: testes, critérios de aceite, commit e **parar** para o teste no celular.
- Não adiantar fases nem adicionar dependências fora do plano sem perguntar.
- Regra ambígua: escolher a opção mais simples e registrar em `DECISIONS.md`.

## Comandos (passam a existir na Fase 0)
- `npm run dev`: desenvolvimento, recompila o Rust ao salvar
- `npm run build`: produção
- `cargo test`, `cargo clippy`, `npx vitest run`

## Rust é o jogo, TypeScript é a casca
- Física, fusões, eras, pontos, derrota, sorteios e mira ficam em `crates/core`, sem `unsafe` e sem conhecer o navegador.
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
