use std::borrow::Cow;
use unicode_normalization::UnicodeNormalization;

pub fn replace_token<'a>(template: &'a str, token: &str, value: &str) -> Cow<'a, str> {
    if token.is_empty() {
        return Cow::Borrowed(template);
    }

    let mut matches = template.match_indices(token).map(|(i, _)| i).peekable();
    if matches.peek().is_none() {
        return Cow::Borrowed(template);
    }

    let mut out = String::with_capacity(template.len() + value.len());
    let mut last = 0;
    for i in matches {
        out.push_str(&template[last..i]);
        out.push_str(value);
        last = i + token.len();
    }
    out.push_str(&template[last..]);
    Cow::Owned(out)
}

pub fn normalize_text(input: &str) -> String {
    // Multi-codepoint-to-multi-char replacements first (ellipsis -> "...")
    let expanded = input.trim().replace(['\u{2026}'], "...");

    // NFKC: width folding + combining-char composition
    let nfkc: String = expanded.nfkc().collect();

    // Single-char punctuation folding NFKC won't do
    nfkc.chars()
        .map(|c| match c {
            '\u{2018}' | '\u{2019}' | '\u{201A}' | '\u{201B}' | '\u{FF07}' => '\'',
            '\u{201C}' | '\u{201D}' | '\u{201E}' | '\u{201F}' | '\u{FF02}' => '"',
            '\u{2013}' | '\u{2014}' | '\u{2212}' => '-',
            '\u{00A0}' | '\u{3000}' => ' ',
            _ => c,
        })
        .collect()
}
