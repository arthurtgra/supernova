# Supernova

Jogo para celular: combine partículas iguais para fazer uma estrela crescer. Regras em Rust/WASM, apresentação em TypeScript e PixiJS.

**Jogar:** https://arthurtgra.github.io/supernova/

Em desenvolvimento, uma fase por vez: ver [PLANO-SUPERNOVA.md](PLANO-SUPERNOVA.md) e [DECISIONS.md](DECISIONS.md).

## Rodar

Requer [Rust](https://rustup.rs) e Node 22.12 ou mais novo. No Windows, o Rust precisa das Build Tools do Visual Studio (C++).

```sh
npm install
npm run dev
```

A versão do Rust e o alvo WASM vêm de `rust-toolchain.toml`. Na primeira vez, o script compila o `wasm-bindgen-cli` em `.tools/`, o que leva cerca de um minuto. Para testar no celular, use o endereço "Network" mostrado no terminal, na mesma rede Wi-Fi.

- `npm run build`: produção, em `dist/`
- `npm test`: testes em Rust e da ponte com o WASM (depois de um `dev` ou `build`)
- `?debug=1` na URL: FPS, tempos, memória e um botão que cria 60 corpos
