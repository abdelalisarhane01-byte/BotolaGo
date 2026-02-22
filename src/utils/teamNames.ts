/**
 * Utility for shortening Botola Pro team names to fit in tight UI spaces.
 *
 * Rules:
 *  1. If the name already fits within maxLength, return it unchanged.
 *  2. Try abbreviating common prefixes (e.g. "Olympique" -> "O.", "CR" stays "CR").
 *  3. If still too long, truncate the last word with a period.
 */

const PREFIX_ABBREVIATIONS: Record<string, string> = {
  Olympique: 'O.',
  Olympic: 'O.',
  Renaissance: 'R.',
  Jeunesse: 'J.',
  Association: 'Assoc.',
  Sportive: 'S.',
  Sportif: 'S.',
  Athletic: 'Ath.',
  Athletique: 'Ath.',
  Hassania: 'HUSA',
  Maghreb: 'M.',
  Ittihad: 'I.',
  Mouloudia: 'MCO',
  Union: 'U.',
  Difaa: 'DHJ',
  Rapide: 'R.',
  Racing: 'R.',
  Chabab: 'Ch.',
};

export function shortenTeamName(name: string, maxLength: number = 14): string {
  if (!name) return '';
  if (name.length <= maxLength) return name;

  const words = name.split(/\s+/);

  // Step 1: Try abbreviating the first word if it has a known abbreviation
  if (words.length >= 2 && PREFIX_ABBREVIATIONS[words[0]]) {
    const abbreviated = [PREFIX_ABBREVIATIONS[words[0]], ...words.slice(1)].join(' ');
    if (abbreviated.length <= maxLength) return abbreviated;

    // Still too long — truncate last word
    const abbrWords = abbreviated.split(/\s+/);
    if (abbrWords.length >= 3) {
      const truncated = [...abbrWords.slice(0, -1), abbrWords[abbrWords.length - 1].charAt(0) + '.'].join(' ');
      if (truncated.length <= maxLength) return truncated;
    }
  }

  // Step 2: If multi-word, truncate the last word
  if (words.length >= 3) {
    const truncated = [...words.slice(0, -1), words[words.length - 1].charAt(0) + '.'].join(' ');
    if (truncated.length <= maxLength) return truncated;
  }

  // Step 3: If two words, abbreviate first word to initials + keep second
  if (words.length >= 2) {
    const short = words[0].charAt(0) + '. ' + words.slice(1).join(' ');
    if (short.length <= maxLength) return short;

    // Last resort: abbreviate first + truncate last
    const lastResort = words[0].charAt(0) + '. ' + words[1].substring(0, maxLength - 4) + '.';
    return lastResort.substring(0, maxLength);
  }

  // Single long word — just truncate
  return name.substring(0, maxLength - 1) + '.';
}
