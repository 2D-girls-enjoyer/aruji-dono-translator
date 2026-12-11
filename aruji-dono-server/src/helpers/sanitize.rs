#[inline]
pub fn sanitize_jp_text(text: &str) -> String {
    let mut result = String::with_capacity(text.len());
    let mut prev = '\0';

    for character in text.chars() {
        let is_special_character = matches!(
            character,
            '\u{007E}' |  // regular tilde
      '\u{FF5E}' |  // fullwidth tilde
      '\u{301C}' // wave dash
        );

        if is_special_character && character == prev {
            continue;
        }

        result.push(character);
        prev = character;
    }

    result
}
