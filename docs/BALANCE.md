# Equilíbrio

Gerado por `cargo run --release -p supernova-balance`: 1000 partidas por robô, até 2000 lançamentos. O primeiro lança a cada 0,5 s; os outros, a cada 1 s. "Sem fim" conta as que chegaram a esse teto. As decisões estão em `DECISIONS.md`.

| Robô | Maior elemento p10 / mediana / p90 | Recorde | Lançamentos (mediana) | Minutos (mediana) | Pontos (mediana) | Sem fim |
|---|---|---|---|---|---|---|
| Espalha sem parar | Kr / Ag / Ag | Xe | 127 | 1.1 | 4069 | 0 |
| Ao acaso, com calma | Kr / Ag / Ag | Xe | 119 | 1.9 | 4624 | 0 |
| Mira em iguais | Xe / Au / Au | U | 356 | 5.6 | 32324 | 0 |
| Mira e planeja | Au / Au / U | Og | 365 | 6.0 | 42301 | 0 |
