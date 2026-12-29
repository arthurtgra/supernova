# Equilíbrio

Gerado por `cargo run --release -p supernova-balance`: 1000 partidas por robô, um lançamento por segundo, até 2000 lançamentos. "Sem fim" conta as que chegaram a esse teto. As decisões estão em `DECISIONS.md`.

| Robô | Supernovas p10 / mediana / p90 | Máx. | Lançamentos (mediana) | Minutos (mediana) | Pontos (mediana) | Sem fim |
|---|---|---|---|---|---|---|
| Ao acaso, explode assim que pode | 0 / 0 / 1 | 2 | 88 | 1.5 | 1573 | 0 |
| Simples, explode assim que pode | 1 / 3 / 5 | 7 | 255 | 4.2 | 16177 | 0 |
| Simples, espera 2 ferros a mais | 1 / 3 / 5 | 7 | 308 | 5.1 | 22559 | 0 |
