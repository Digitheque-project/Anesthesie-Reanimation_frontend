'use client';

import { Fragment } from 'react';
import { Medicament } from './types';
import { getFrequenceText, formatAriary } from './utils';
import { Icone } from '@/components/ui/Icone';

interface Props {
  medicaments: Medicament[];
  onRemove: (id: string) => void;
  onTogglePremierSoin: (id: string) => void;
  premierSoinEligible?: boolean;
  kitDejaUtilise?: boolean;
}


/** Nom du kit d'une ligne ajoutée depuis un kit (instructions « Kit : <nom> »). */
function nomKit(m: Medicament): string | null {
  const t = String(m.instructions ?? '');
  return t.startsWith('Kit :') ? t.slice(5).trim() || null : null;
}

/**
 * En-tête affiché avant la première ligne d'un kit : nom du kit, nombre
 * d'articles et bouton pour retirer tout le kit ; ses médicaments suivent.
 */
function EnTeteKit({ medicaments, index, onRemove }: { medicaments: Medicament[]; index: number; onRemove: (id: string) => void }) {
  const nom = nomKit(medicaments[index]);
  if (!nom || (index > 0 && nomKit(medicaments[index - 1]) === nom)) return null;
  const groupe: Medicament[] = [];
  for (let i = index; i < medicaments.length && nomKit(medicaments[i]) === nom; i++) groupe.push(medicaments[i]);
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: index > 0 ? 10 : 0, marginBottom: 4, padding: '6px 10px', borderRadius: 8, background: '#EEF2FF', border: '1px solid #C7D2FE', color: '#3730A3' }}>
      <span style={{ fontSize: 12, fontWeight: 800 }}>
        Kit : {nom}
        <span style={{ marginLeft: 6, fontWeight: 600, color: '#4F46E5' }}>({groupe.length} article{groupe.length > 1 ? 's' : ''})</span>
      </span>
      <button type="button" onClick={() => groupe.forEach((m) => onRemove(m.id))} style={{ fontSize: 11, fontWeight: 700, color: '#B91C1C', background: 'transparent', border: 'none', cursor: 'pointer' }}>
        Retirer le kit
      </button>
    </div>
  );
}

export default function MedicamentList({ medicaments, onRemove, onTogglePremierSoin, premierSoinEligible, kitDejaUtilise }: Props) {
  const totalPrescription = medicaments.reduce((sum, m) => sum + (m.quantite * (m.prixUnitaire || 0)), 0);
  const totalPremierSoin = premierSoinEligible && !kitDejaUtilise
    ? medicaments.filter(m => m.premierSoin).reduce((sum, m) => sum + (m.quantite * (m.prixUnitaire || 0)), 0)
    : 0;
  const totalAPayer = Math.max(totalPrescription - totalPremierSoin, 0);

  return (
    <>
      <div className="sh mb12">Prescriptions ajoutées{' '}<span style={{background:'var(--navy)',color:'#fff',borderRadius:'10px',padding:'1px 7px',fontSize:'10px',marginLeft:'5px'}}>{medicaments.length}</span></div>
      <div className="mb12">
        {medicaments.length === 0 ? (
          <div style={{textAlign:'center',padding:'20px',color:'var(--txt3)',fontSize:'13px'}}>Aucune prescription médicamenteuse ajoutée</div>
        ) : medicaments.map((m, indexKit) => (
          <Fragment key={m.id}>
          <EnTeteKit medicaments={medicaments} index={indexKit} onRemove={onRemove} />
          <div key={m.id} className="rxi" style={m.premierSoin && !kitDejaUtilise ? { borderLeft: '3px solid var(--blue-ps)', background: 'var(--blue-ps-lt)' } : undefined}>
            <div className="rxi-ic"><Icone nom="medication" /></div>
            <div className="rxi-m" style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, width: '100%' }}>
                <div style={{ flex: 1 }}>
                  <h4>{m.nom} {m.dose} — qté : {m.quantite}{m.quantiteType ? ` ${m.quantiteType}` : ''}{m.estDon && <span style={{ marginLeft: 8, padding: '1px 8px', borderRadius: 999, fontSize: 10.5, fontWeight: 800, textTransform: 'uppercase', background: '#D1FAE5', color: '#047857' }}>Stock des dons · gratuit</span>}</h4>
                  <p>{getFrequenceText(m.frequenceType, m.frequenceValeur)} · {m.dureeJours} jours {m.voie && `· ${m.voie}`}</p>
                  {m.prixUnitaire != null && m.prixUnitaire > 0 && (
                    <p style={{fontSize:11,color:'var(--navy)',fontWeight:600,marginTop:3}}>
                      {m.quantite} × {formatAriary(m.prixUnitaire)} = {formatAriary(m.quantite * m.prixUnitaire)}
                    </p>
                  )}
                  {(m.dateDebut || m.heureDebut) && <p style={{fontSize:11,color:'var(--txt3)',marginTop:3}}>{m.dateDebut && `Début : ${m.dateDebut}`}{m.heureDebut && ` à ${m.heureDebut}`}</p>}
                  {m.instructions && !nomKit(m) && <p style={{fontSize:11,color:'var(--txt3)',marginTop:2}}>{m.instructions}</p>}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, flexShrink: 0, marginLeft: 8 }}>
              {premierSoinEligible && !kitDejaUtilise && (
                <button
                  onClick={() => onTogglePremierSoin(m.id)}
                  title={m.premierSoin ? 'Retirer du Premier Soin' : 'Ajouter au Premier Soin'}
                  aria-label={m.premierSoin ? 'Retirer du Premier Soin' : 'Ajouter au Premier Soin'}
                  style={{
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
                    padding: '6px 8px', borderRadius: 8,
                    border: m.premierSoin ? '1px solid var(--blue-ps-dk, #034b68)' : '1px solid var(--blue-ps-bdr, #b8d4e3)',
                    cursor: 'pointer',
                    background: m.premierSoin ? 'var(--blue-ps, #05668d)' : 'var(--blue-ps-lt, #ebf5fb)',
                    color: m.premierSoin ? '#fff' : 'var(--blue-ps-dk, #034b68)',
                    boxShadow: m.premierSoin ? '0 2px 6px rgba(5,102,141,.3)' : 'none',
                    transition: 'all 0.2s',
                    minWidth: 72,
                  }}
                >
                  <Icone nom={m.premierSoin ? 'remove_circle' : 'add_circle'} style={{ fontSize: 18 }} />
                  <span style={{ fontSize: 9, fontWeight: 800, lineHeight: 1.15, textAlign: 'center', whiteSpace: 'nowrap' }}>
                    {m.premierSoin ? 'Retirer' : 'Ajouter'}<br />Premier Soin
                  </span>
                </button>
              )}
              <button className="bdel" onClick={() => onRemove(m.id)}><Icone nom="delete" /></button>
            </div>
          </div>
          </Fragment>
        ))}
      </div>
      {medicaments.length > 0 && totalPrescription > 0 && (
        <div style={{ background: 'var(--navy-lt)', borderRadius: 10, padding: '10px 14px', marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--navy)' }}>Total estimé</span>
            <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--navy)' }}>{formatAriary(totalPrescription)}</span>
          </div>
          {totalPremierSoin > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, paddingTop: 4, borderTop: '1px dashed var(--blue-ps-bdr)' }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--blue-ps)', display: 'flex', alignItems: 'center', gap: 4 }}>
                <Icone nom="local_hospital" style={{ fontSize: 14 }} />
                Premier Soin
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--blue-ps, #05668d)' }}>- {formatAriary(totalPremierSoin)}</span>
            </div>
          )}
          {totalPremierSoin > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, paddingTop: 6, borderTop: '1px solid var(--bdr)' }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--txt)' }}>Total à payer</span>
              <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--green-dk, #16a34a)' }}>{formatAriary(totalAPayer)}</span>
            </div>
          )}
        </div>
      )}
    </>
  );
}
