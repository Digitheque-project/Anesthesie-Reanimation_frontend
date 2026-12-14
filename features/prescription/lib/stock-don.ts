import type { StockItem } from '../components/medicale/types';

/**
 * Recherche de médicament (29/11/2026) : deux lignes par article de la
 * pharmacie — le stock normal (payant, prix de vente) et, s'il en reste, le
 * stock des dons (gratuit). Le prescripteur choisit la ligne ; le choix part
 * avec la prescription (estDon) et la pharmacie délivre depuis ce stock.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function suggestionsParStock(results: any[]): StockItem[] {
  const lignes: StockItem[] = [];
  for (const item of Array.isArray(results) ? results : []) {
    if (item?.is_active === false) continue;
    const base = {
      code: String(item.id),
      nom: item.dci,
      dose: item.dosage,
      conditionnement: item.conditionnement,
      forme: item.forme,
      packagingType: item.packaging_type ?? null,
      unitsPerBox: item.units_per_box ?? null,
      unitsPerBlister: item.units_per_blister ?? null,
      articleType: item.article_type,
    };
    const normal = item.stock_detail_normal != null ? Number(item.stock_detail_normal) : Number(item.stock_total || 0);
    const don = Number(item.stock_detail_don || 0);
    lignes.push({ ...base, stockDisponible: normal, purchasePrice: Number(item.sale_price) || Number(item.purchase_price) || 0, estDon: false });
    if (don > 0) lignes.push({ ...base, stockDisponible: don, purchasePrice: 0, estDon: true });
  }
  return lignes;
}
