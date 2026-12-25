/**
 * Whole words, without accents. Common words that also work as insults (perra, zorra,
 * negro, retrasado) stay out: here they are usually mobs, colours or late events.
 */
const OFFENSIVE_WORDS: readonly string[] = [
  // Spanish
  'put(?:a|o|as|os|ita|ito|ada|adas|azo|ero|eros)',
  'hijueputa',
  'hdp',
  'ptm',
  'mierdas?',
  'cabron(?:a|es|as)?',
  'pendej(?:o|a|os|as|ada|adas)',
  'gilipollas?',
  'coño',
  'polla',
  'verga',
  'culos?',
  'culia(?:o|a|os|as|do|da|dos|das)',
  'conchetumare',
  'conchatumadre',
  'chinga(?:r|da|do|tumadre)?',
  'maric(?:a|as|on|ones|onazo)',
  'maracos?',
  'malparid(?:o|a|os|as)',
  'imbecil(?:es)?',
  'idiotas?',
  'mongolic(?:o|a|os|as)',
  'subnormal(?:es)?',
  // English
  '(?:mother)?fuck(?:s|er|ers|ed|ing|in)?',
  'stfu',
  'kys',
  '(?:bull)?shit(?:s|ty)?',
  'bitch(?:es)?',
  'cunts?',
  'assholes?',
  'whores?',
  'sluts?',
  'faggots?',
  'nigg(?:er|ers|a|as)',
  'retard(?:s|ed)',
];

/** Every letter may be repeated ("puuuta"), so stretching a word does not hide it. */
const OFFENSIVE_PATTERN = new RegExp(
  `(?<![a-zñ])(?:${OFFENSIVE_WORDS.map((word) => word.replace(/[a-zñ]/g, '(?:$&+)')).join('|')})(?![a-zñ])`,
);

const LOOKALIKES: Readonly<Record<string, string>> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
  '!': 'i',
};

/** Letters one by one, split by spaces or signs: "p u t a", "p.u.t.a". */
const SPELLED_OUT = /(?<![a-zñ])[a-zñ](?:[^a-zñ]+[a-zñ](?![a-zñ]))+/g;

/** Lower case, without accents or invisible characters. The ñ stays: "coño" is not "cono". */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/n\u0303/g, 'ñ')
    .replace(/[\u0300-\u036f\u200b-\u200d\ufeff]/g, '');
}

function matches(text: string): boolean {
  if (OFFENSIVE_PATTERN.test(text)) return true;
  const spelledOut = text.match(SPELLED_OUT) ?? [];
  return spelledOut.some((run) => OFFENSIVE_PATTERN.test(run.replace(/[^a-zñ]/g, '')));
}

/** Whether the text has insults or slurs, in Spanish or English. */
export function hasOffensiveLanguage(text: string): boolean {
  const plain = normalize(text);
  // Both readings count: in "put4" the digit is a letter, in "puta123" it is not.
  const readAsLetters = plain.replace(
    /[013457@$]|!(?=[a-zñ])/g,
    (sign) => LOOKALIKES[sign] ?? sign,
  );
  return matches(plain) || matches(readAsLetters);
}
