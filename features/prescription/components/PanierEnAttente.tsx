'use client';

import { useState } from 'react';
import { usePrescriptionPanier } from '@/features/prescription/contexts/PrescriptionPanierContext';
import ValidationPopup from './ValidationPopup';

/**
 * Panier toujours visible : après « Ajouter une autre », les prescriptions
 * validées restent en attente d'envoi. Cette barre permet de les revoir et de
 * les envoyer à tout moment, sans devoir prescrire autre chose (15/12/2026).
 */
export default function PanierEnAttente({ patientId }: { patientId: string }) {
  const { panier, sendAll } = usePrescriptionPanier();
  const [ouvert, setOuvert] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const enAttente = panier.items.filter((i) => i.status === 'draft').length;

  if (enAttente === 0 && !message) return null;

  return (
    <>
      <div
        style={{
          position: 'sticky', bottom: 12, zIndex: 40, marginTop: 16,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
          padding: '12px 16px', borderRadius: 14, background: '#fff',
          border: '1.5px solid var(--navy, #1e3a5f)', boxShadow: '0 8px 24px rgba(15,23,42,0.15)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <span className="ms" style={{ fontSize: 22, color: 'var(--navy, #1e3a5f)' }}>shopping_cart</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: message && !message.ok ? '#DC2626' : message?.ok ? '#15803D' : 'var(--txt, #1f2937)' }}>
            {enAttente > 0
              ? `${enAttente} prescription${enAttente > 1 ? 's' : ''} en attente d'envoi`
              : message?.texte}
          </span>
        </div>
        {enAttente > 0 ? (
          <button
            type="button"
            onClick={() => { setMessage(null); setOuvert(true); }}
            style={{
              padding: '10px 16px', borderRadius: 10, border: 'none', cursor: 'pointer',
              background: 'linear-gradient(135deg, #1e3a5f, #2d5a8e)', color: '#fff', fontSize: 13, fontWeight: 700,
              display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap',
            }}
          >
            <span className="ms" style={{ fontSize: 18 }}>send</span>
            Voir et envoyer
          </button>
        ) : (
          <button type="button" onClick={() => setMessage(null)} aria-label="Fermer" style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#6b7280' }}>
            <span className="ms" style={{ fontSize: 18 }}>close</span>
          </button>
        )}
      </div>
      <ValidationPopup
        isOpen={ouvert}
        onClose={() => setOuvert(false)}
        onAddNew={() => undefined}
        onSendAll={async () => {
          setEnvoi(true);
          try {
            const r = await sendAll(patientId);
            setMessage(r?.allSent ? { ok: true, texte: 'Prescriptions envoyées avec succès' } : { ok: false, texte: "Erreur lors de l'envoi : réessayez" });
          } catch {
            setMessage({ ok: false, texte: "Erreur lors de l'envoi : réessayez" });
          } finally {
            setEnvoi(false);
          }
        }}
        isSending={envoi}
      />
    </>
  );
}
