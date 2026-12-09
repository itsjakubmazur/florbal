// Slovníček pojmů (src/content/glossary.json): vysvětlení slov, která cviky a triky používají (forhend, horní ruka, háček…).
// Text může obsahovat {fhSide} / {bhSide}, doplní se podle držení hole hráče.
import glossary from '../content/glossary.json';

export const allTerms = () => glossary;
export const getTerm = (id) => glossary.find((t) => t.id === id) || null;

/** Text pojmu pro dané držení hole. */
export const termText = (t, grip = 'right') => t.text
  .replace(/\{fhSide\}/g, grip === 'left' ? 'vlevo' : 'vpravo')
  .replace(/\{bhSide\}/g, grip === 'left' ? 'vpravo' : 'vlevo');

/** Pojmy, které se objevují v textu (v pořadí slovníčku, každý jednou). */
export function termsIn(...texts) {
  const s = texts.filter(Boolean).join(' ').toLowerCase();
  return glossary.filter((t) => t.match.some((m) => s.includes(m.toLowerCase())));
}
