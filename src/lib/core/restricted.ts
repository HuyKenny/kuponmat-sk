/**
 * Shops that are never auto-published: adult, gambling, dating (age limits / licences / platform rules).
 * An editor can still publish them by hand in the admin after checking the rules.
 */
import { normalize } from './text';

// substring match on purpose: "Isexshop", "Sexicek", "LolipopCZ" have no word boundary before the keyword
const RE = /(erot|sex|porn|swing|kasin|casino|poker|hazard|stavk|betting|sazk|lotter|sloty|slots|seznamk|zoznamk|dating|flirt|vimax|erecta|erekc|potenc)/;

export function restrictedReason(name: string, domain: string, categories: string[] = []): string | null {
  const hay = normalize(`${name} ${domain} ${categories.join(' ')}`);
  const m = RE.exec(hay);
  if (!m) return null;
  return /kasin|casino|poker|hazard|stavk|betting|sazk|lotter|slo/.test(m[1]!) ? 'hazard' : /seznamk|zoznamk|dating|flirt/.test(m[1]!) ? 'zoznamka' : 'obsah pre dospelých';
}
