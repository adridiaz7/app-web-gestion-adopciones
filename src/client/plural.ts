const UNACCENT: Record<string, string> = { á: "a", é: "e", í: "i", ó: "o", ú: "u" };

/**
 * T-47: the plural of a Spanish noun, for species names that the admin can add (CU-46):
 * "Perro" → "Perros", "Roedor" → "Roedores", "Hurón" → "Hurones", "Pez" → "Peces".
 * The basic rules only; enough for the names of animals.
 */
export function pluralEs(name: string): string {
  if (/[aeiouáéó]$/i.test(name)) return `${name}s`;
  if (/[íú]$/i.test(name)) return `${name}es`;
  if (/z$/i.test(name)) return `${name.slice(0, -1)}ces`;
  // "-ón" → "-ones": the stress stays on the same syllable, which is no longer the last one.
  return `${name.replace(/([áéíóú])([^aeiouáéíóú]*)$/i, (_match, vowel: string, rest: string) => `${UNACCENT[vowel] ?? vowel}${rest}`)}es`;
}
