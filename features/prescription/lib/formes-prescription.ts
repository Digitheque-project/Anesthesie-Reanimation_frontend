// Choix du « Type / forme » d'une ligne de prescription (liste fermée).
// Demande du 14/12 : le prescripteur ne tape plus le type à la main — il
// choisit l'unité, la plaquette ou la boîte de l'article, et la pharmacie
// convertit (2 boîtes de 100 → 200 pièces). Même calcul que
// pharmacie-back src/lib/quantite-prescrite.ts (unitesPar).

export type ConditionnementArticle = {
  forme?: string | null;
  packagingType?: string | null;
  unitsPerBox?: number | string | null;
  unitsPerBlister?: number | string | null;
};

export type OptionForme = {
  /** Clé du tableau de correspondance du formulaire (« Boîte », « Plaquette », « Comprimé »…). */
  cle: string;
  /** Texte affiché dans la liste. */
  libelle: string;
  /** Nombre d'unités de vente dans 1 choix (1 pour l'unité). */
  unites: number;
};

const sansAccent = (s: unknown) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

const positif = (v: unknown): number | null => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** « comprimé » → « comprimés » quand n > 1. */
export function pluriel(mot: string, n: number): string {
  const m = mot.toLowerCase();
  if (n <= 1 || /[sxz]$/.test(m) || ['ml', 'l', 'g', 'mg', 'µg'].includes(m)) return m;
  return `${m}s`;
}

/**
 * Choix possibles pour l'article choisi dans le stock :
 * son unité (toujours), la plaquette (article vendu en plaquettes) et la
 * boîte (si elle contient plus d'une unité).
 */
export function optionsFormeArticle(article: ConditionnementArticle, cles: string[]): OptionForme[] {
  const forme = sansAccent(article.forme);
  // Unité de délivrance : la forme (Comprimé, Gélule…), sinon le conditionnement
  // quand c'est lui l'unité (Flacon, Ampoule, Sachet, Poche…), sinon « Unité ».
  const conditionnement = sansAccent(article.packagingType);
  const cleUnite =
    (forme && cles.find((c) => sansAccent(c) === forme)) ||
    (conditionnement && !['plaquette', 'boite'].includes(conditionnement) && cles.find((c) => sansAccent(c) === conditionnement)) ||
    cles.find((c) => sansAccent(c) === 'unite') ||
    'Unité';
  const options: OptionForme[] = [{ cle: cleUnite, libelle: cleUnite, unites: 1 }];

  const parBoite = positif(article.unitsPerBox);
  const parPlaquette = positif(article.unitsPerBlister);
  const enPlaquettes = sansAccent(article.packagingType) === 'plaquette';

  if (enPlaquettes && parPlaquette && parPlaquette > 1) {
    options.push({ cle: 'Plaquette', libelle: `Plaquette (${parPlaquette} ${pluriel(cleUnite, parPlaquette)})`, unites: parPlaquette });
  }
  const boite = enPlaquettes ? (parBoite && parPlaquette ? parBoite * parPlaquette : parBoite) : parBoite;
  if (boite && boite > 1) {
    options.push({ cle: 'Boîte', libelle: `Boîte (${boite} ${pluriel(cleUnite, boite)})`, unites: boite });
  }
  return options;
}

/** « = 200 comprimés » sous la quantité quand le choix est une boîte ou une plaquette. */
export function equivalentUnites(options: OptionForme[] | null, cle: string, quantite: number): string {
  if (!options) return '';
  const choix = options.find((o) => o.cle === cle);
  if (!choix || choix.unites <= 1) return '';
  const total = (Number(quantite) || 1) * choix.unites;
  return `= ${total} ${pluriel(options[0].cle, total)} à délivrer`;
}
