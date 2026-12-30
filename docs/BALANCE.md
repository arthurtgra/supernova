# Equilíbrio

Gerado por `cargo run --release -p supernova-balance`: 1000 partidas por robô, até 2000 lançamentos. O primeiro lança a cada 0,5 s; os outros, a cada 1 s. "Sem fim" conta as que chegaram a esse teto. As decisões estão em `DECISIONS.md`.

| Robô | Supernovas p10 / mediana / p90 | Máx. | Lançamentos (mediana) | Minutos (mediana) | Pontos (mediana) | Maior peça (mediana) | Sem fim |
|---|---|---|---|---|---|---|---|
| Espalha sem parar | 0 / 0 / 0 | 1 | 72 | 0.6 | 1517 | Kr | 0 |
| Ao acaso, com calma | 0 / 0 / 0 | 1 | 67 | 1.1 | 1800 | Kr | 0 |
| Mira em iguais | 0 / 1 / 1 | 5 | 175 | 2.9 | 14742 | Xe | 0 |
| Mira e planeja | 0 / 1 / 4 | 6 | 201 | 3.3 | 21034 | Xe | 0 |
