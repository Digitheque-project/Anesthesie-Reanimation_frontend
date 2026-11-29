/**
 * En-tête officiel des documents PDF (jsPDF), identique dans tous les modules
 * (28/11/2026) : REPOBLIKAN'I MADAGASIKARA, la devise, Ministère de la Santé
 * Publique, nom du CHU et service — tout centré —, logo du CHU à gauche.
 * Le CHU, son logo et le service sont lus dans le jeton de connexion (jamais
 * écrits en dur). Autonome : ce fichier est recopié tel quel dans chaque front.
 *
 * Retourne l'ordonnée (mm) à partir de laquelle écrire le contenu.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = any;

function lireJeton(): { jeton: string; chu: string; logo: string; service: string } | null {
  const vus: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) vus.push(localStorage.getItem(localStorage.key(i) || '') || '');
  } catch { /* stockage indisponible */ }
  try {
    for (let i = 0; i < sessionStorage.length; i++) vus.push(sessionStorage.getItem(sessionStorage.key(i) || '') || '');
  } catch { /* stockage indisponible */ }
  try {
    document.cookie.split(';').forEach((c) => vus.push(decodeURIComponent(c.split('=').slice(1).join('='))));
  } catch { /* cookies indisponibles */ }
  for (const v of vus) {
    const m = String(v).match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/);
    if (!m) continue;
    try {
      const b = m[0].split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const p = JSON.parse(decodeURIComponent(escape(atob(b + '==='.slice((b.length + 3) % 4)))));
      const s = p?.services?.[0];
      if (s) return { jeton: m[0], chu: s.chu?.name ?? '', logo: s.chu?.logoUrl ?? s.chu?.logo ?? '', service: s.serviceName ?? '' };
    } catch { /* jeton illisible */ }
  }
  return null;
}

async function logoEnDataUrl(url: string, jeton: string): Promise<string | null> {
  if (!url) return null;
  try {
    const r = await fetch(url, { headers: jeton ? { Authorization: `Bearer ${jeton}` } : {} });
    if (!r.ok) return null;
    const b = await r.blob();
    return await new Promise((ok) => {
      const fr = new FileReader();
      fr.onload = () => ok(String(fr.result || ''));
      fr.onerror = () => ok(null);
      fr.readAsDataURL(b);
    });
  } catch {
    return null;
  }
}

// chu / logoDataUrl : fournis par l'appelant quand le jeton n'est pas lisible
// dans le navigateur (Pharmacie : cookie httpOnly) — 29/11/2026.
export async function dessinerEnteteOfficiel(
  doc: Doc,
  options: { service?: string; margeX?: number; haut?: number; chu?: string | null; logoDataUrl?: string | null } = {},
): Promise<number> {
  const lu = lireJeton();
  const info = lu || options.chu ? { jeton: lu?.jeton ?? '', chu: options.chu || lu?.chu || '', logo: lu?.logo ?? '', service: lu?.service ?? '' } : null;
  const largeur = doc.internal.pageSize.getWidth();
  const marge = options.margeX ?? 12;
  const haut = options.haut ?? 10;
  const centre = largeur / 2;
  const service = options.service ?? info?.service ?? '';

  const logo = options.logoDataUrl ?? (info ? await logoEnDataUrl(info.logo, info.jeton) : null);
  if (logo) {
    try {
      const format = /image\/png/.test(logo) ? 'PNG' : 'JPEG';
      doc.addImage(logo, format, marge, haut - 2, 20, 20);
    } catch { /* logo illisible : en-tête sans logo */ }
  }

  const trait = (y: number) => {
    doc.setDrawColor(0);
    doc.setLineWidth(0.3);
    doc.line(centre - 10, y, centre + 10, y);
  };
  doc.setTextColor(0);
  let y = haut + 2;
  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.text("REPOBLIKAN'I MADAGASIKARA", centre, y, { align: 'center' });
  y += 4.2;
  doc.setFont('times', 'italic');
  doc.setFontSize(9);
  doc.text('Fitiavana – Tanindrazana – Fandrosoana', centre, y, { align: 'center' });
  y += 2.5;
  trait(y);
  y += 4;
  doc.setFont('times', 'bold');
  doc.text('MINISTÈRE DE LA SANTÉ PUBLIQUE', centre, y, { align: 'center' });
  if (info?.chu) {
    y += 2.5;
    trait(y);
    y += 4;
    doc.text(info.chu.toUpperCase(), centre, y, { align: 'center' });
  }
  if (service) {
    y += 4;
    doc.setFont('times', 'normal');
    doc.setFontSize(8.5);
    doc.text(`SERVICE : ${service.toUpperCase()}`, centre, y, { align: 'center' });
  }
  y = Math.max(y, haut + 20) + 3;
  doc.setLineWidth(0.5);
  doc.line(marge, y, largeur - marge, y);
  doc.setFont('helvetica', 'normal');
  return y + 6;
}

/** Imprime le PDF (aperçu d'impression du navigateur) au lieu de le télécharger. */
export function imprimerPdf(doc: Doc): void {
  try {
    doc.autoPrint();
    const url = doc.output('bloburl');
    const w = window.open(url, '_blank');
    if (!w) doc.save('document.pdf');
  } catch {
    doc.save('document.pdf');
  }
}
