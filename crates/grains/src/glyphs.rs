//! Símbolos dos elementos em pontos, na mesma grade dos grãos.

pub const HEIGHT: i32 = 7;

/// Linhas de cima para baixo; `#` é ponto aceso. A largura é a da linha.
type Glyph = [&'static str; HEIGHT as usize];

fn glyph(letter: char) -> Glyph {
    match letter {
        'H' => ["#..#", "#..#", "#..#", "####", "#..#", "#..#", "#..#"],
        'C' => ["####", "#...", "#...", "#...", "#...", "#...", "####"],
        'O' => [".##.", "#..#", "#..#", "#..#", "#..#", "#..#", ".##."],
        'S' => ["####", "#...", "#...", "####", "...#", "...#", "####"],
        'F' => ["####", "#...", "#...", "###.", "#...", "#...", "#..."],
        'K' => ["#..#", "#..#", "#.#.", "##..", "#.#.", "#..#", "#..#"],
        'A' => [".##.", "#..#", "#..#", "####", "#..#", "#..#", "#..#"],
        'X' => ["#..#", "#..#", "#..#", ".##.", "#..#", "#..#", "#..#"],
        'U' => ["#..#", "#..#", "#..#", "#..#", "#..#", "#..#", "####"],
        'e' => ["...", "...", "###", "#.#", "###", "#..", "###"],
        'i' => ["#", ".", "#", "#", "#", "#", "#"],
        'r' => ["...", "...", "###", "#..", "#..", "#..", "#.."],
        'g' => ["...", "...", "###", "#.#", "###", "..#", "###"],
        'u' => ["...", "...", "#.#", "#.#", "#.#", "#.#", "###"],
        _ => [""; HEIGHT as usize],
    }
}

/// Largura do símbolo em pontos, com um de espaço entre as letras.
pub fn width(symbol: &str) -> i32 {
    symbol
        .chars()
        .map(|letter| glyph(letter)[0].len() as i32 + 1)
        .sum::<i32>()
        - 1
}

/// Chama `dot` para cada ponto aceso, com a origem no canto de cima.
pub fn each_dot(symbol: &str, mut dot: impl FnMut(i32, i32)) {
    let mut left = 0;
    for letter in symbol.chars() {
        let rows = glyph(letter);
        for (y, row) in rows.iter().enumerate() {
            for (x, cell) in row.bytes().enumerate() {
                if cell == b'#' {
                    dot(left + x as i32, y as i32);
                }
            }
        }
        left += rows[0].len() as i32 + 1;
    }
}
