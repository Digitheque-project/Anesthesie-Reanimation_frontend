'use client'
import { Suspense } from "react";

import { useState, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { apiClient } from '@/lib/api/client'
import { patientService } from '@/lib/api'
import { formaterIdDossier } from '@/lib/patient'
import MomentsTimeline from '@/components/bloc/moments-operatoire/MomentsTimeline'
import SurveillancePanel from '@/components/bloc/surveillance/SurveillancePanel'
import RoleGate from '@/components/bloc/auth/RoleGate'
import { RoleClinique } from '@/lib/auth/role-clinique'
import BackButton from '@/components/bloc/layout/BackButton'
import PasserButton from '@/components/bloc/layout/PasserButton'
import ErreurChargementBanner from '@/components/bloc/layout/ErreurChargementBanner'
import VoirDossierButton from '@/components/bloc/patient/VoirDossierButton'
import PrescriptionCpaModal from '@/components/bloc/prescription/PrescriptionCpaModal'
import ConfirmationRecapModal, { RecapSection } from '@/components/ui/ConfirmationRecapModal'
import { useDraftAutosave, chargerBrouillon, effacerBrouillon, type Brouillon } from '@/lib/hooks/useDraftAutosave'
import { useRole } from '@/lib/hooks/useRole'
import { Icone } from '@/components/ui/Icone'
import { succes } from '@/lib/succes';

export default function ActivitePendantOperationPage() {
  return (
    <RoleGate
      allowedRoles={[RoleClinique.ANESTHESISTE, RoleClinique.IBODE, RoleClinique.MAJOR]}
      message="Cette page (chronologie de l'opération) n'est pas accessible pour votre rôle."
    >
      <Suspense fallback={<div>Chargement...</div>}>
        <ActivitePendantOperationPageContent />
      </Suspense>
    </RoleGate>
  );
}

function ActivitePendantOperationPageContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const patientId = searchParams.get('patientId') || ''
  const patientNom = searchParams.get('patientNom') || 'Patient'
  const intervention = searchParams.get('intervention') || ''
  const [patient, setPatient] = useState<any>(null)
  const [prescrireOuvert, setPrescrireOuvert] = useState(false)
  const [erreurPatient, setErreurPatient] = useState(false)
  // Pendant l'opération, seul l'anesthésiste a une interface active ici (formulaire clinique et
  // boutons de chronologie) — l'IBODE n'a aucune interface à ce stade (voir MomentsTimeline),
  // le Major consulte sans agir. Tous deux ne voient que l'historique en lecture seule.
  const { estAnesthesiste } = useRole()

  const chargerPatient = () => {
    if (!patientId) return
    setErreurPatient(false)
    patientService.getById(patientId).then(setPatient).catch((err) => { console.error(err); setErreurPatient(true) })
  }

  useEffect(() => { chargerPatient() }, [patientId])

  // État du formulaire (hors constantes, gérées par SurveillancePanel)
  const [form, setForm] = useState({
    dateOperation: new Date().toLocaleDateString('sv-SE'),
    perfusions: '', transfusions: '', journalSorties: '',
    intubationOT: false, sArme: false, masqueLarynge: false,
    ventilationSpontanee: '', ventilationAssistee: '', ventilationControlee: '', ventilationPEEP: '', ventilationCircuitFerme: '',
    ventilationSpontaneeOn: false, ventilationAssisteeOn: false, ventilationControleeOn: false, ventilationPEEPOn: false, ventilationCircuitFermeOn: false,
  })

  const [loading, setLoading] = useState(false)
  const [showRecap, setShowRecap] = useState(false)

  // Filet de sécurité contre la perte de saisie en cliquant "Retour" avant validation — ne
  // couvre que ce formulaire (apports, sorties, ventilation) : les constantes de SurveillancePanel
  // sont déjà sauvegardées en continu côté backend, pas besoin de brouillon pour elles.
  const brouillonKey = patientId ? `activite-perop-brouillon:${patientId}` : null
  useDraftAutosave(brouillonKey, form)
  const [brouillonTrouve, setBrouillonTrouve] = useState<Brouillon<typeof form> | null>(null)
  useEffect(() => {
    if (!brouillonKey) return
    const brouillon = chargerBrouillon<typeof form>(brouillonKey)
    if (brouillon) setBrouillonTrouve(brouillon)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brouillonKey])
  const restaurerBrouillon = () => {
    if (!brouillonTrouve) return
    setForm(brouillonTrouve.data)
    setBrouillonTrouve(null)
  }
  // Enregistrement ActivitePerOp de ce patient — créé tôt (dès l'arrivée sur l'écran) pour que
  // les constantes puissent y être rattachées et synchronisées en temps réel au fur et à mesure
  // de l'opération, plutôt qu'une seule grosse saisie à la toute fin.
  const [activiteId, setActiviteId] = useState<string | null>(null)

  useEffect(() => {
    if (!patientId) return
    let annule = false
    apiClient.get('/activites-per-op', { params: { patientId, limite: 1 } })
      .then(async ({ data }) => {
        if (annule) return
        const existante = data?.data?.[0]
        if (existante) { setActiviteId(existante.id); return }
        const { data: creee } = await apiClient.post('/activites-per-op', {
          patientId,
          dateOperation: new Date().toLocaleDateString('sv-SE'),
          intubationOT: false,
          sArme: false,
          masqueLarynge: false,
        })
        if (!annule) setActiviteId(creee.id)
      })
      .catch(console.error)
    return () => { annule = true }
  }, [patientId])

  const handleSubmit = async () => {
    if (!activiteId) return
    setLoading(true)
    try {
      await apiClient.patch(`/activites-per-op/${activiteId}`, {
        dateOperation: form.dateOperation,
        perfusions: form.perfusions,
        transfusions: form.transfusions,
        journalSorties: form.journalSorties,
        intubationOT: form.intubationOT,
        sArme: form.sArme,
        masqueLarynge: form.masqueLarynge,
        ventilation: {
          spontanee: form.ventilationSpontaneeOn ? (form.ventilationSpontanee || 'Oui') : undefined,
          assistee: form.ventilationAssisteeOn ? (form.ventilationAssistee || 'Oui') : undefined,
          controlee: form.ventilationControleeOn ? (form.ventilationControlee || 'Oui') : undefined,
          peep: form.ventilationPEEPOn ? (form.ventilationPEEP || 'Oui') : undefined,
          circuitFerme: form.ventilationCircuitFermeOn ? (form.ventilationCircuitFerme || 'Oui') : undefined,
        },
      })
      setShowRecap(false)
      if (brouillonKey) effacerBrouillon(brouillonKey)

      succes('Activité enregistrée ! Passage à la check-list après intervention.')
      router.push(`/bloc/apres-operation?patientId=${patientId}&patientNom=${encodeURIComponent(patientNom)}&intervention=${encodeURIComponent(intervention)}`)
    } catch (err: any) {
      console.error(err)
      const message = err.response?.data?.message || err.message || 'Erreur inconnue'
      alert('❌ Erreur : ' + (Array.isArray(message) ? message.join(', ') : message))
    } finally {
      setLoading(false)
    }
  }

  const sectionsRecap: RecapSection[] = [
    {
      titre: 'Apports (entrées)',
      icone: 'input',
      champs: [
        { label: 'Perfusions', valeur: form.perfusions },
        { label: 'Transfusions', valeur: form.transfusions },
      ],
    },
    {
      titre: 'Sorties',
      icone: 'output',
      champs: [
        { label: 'Journal des sorties', valeur: form.journalSorties },
      ],
    },
    {
      titre: 'Ventilation',
      icone: 'ventilator',
      champs: [
        { label: 'Intub. Orotrachéale (IOT)', valeur: form.intubationOT ? 'Oui' : '' },
        { label: 'Intub. Nasotrachéale (INT)', valeur: form.sArme ? 'Oui' : '' },
        { label: 'Masque Laryngé', valeur: form.masqueLarynge ? 'Oui' : '' },
        { label: 'Spontanée', valeur: form.ventilationSpontaneeOn ? (form.ventilationSpontanee || 'Oui') : '' },
        { label: 'Assistée', valeur: form.ventilationAssisteeOn ? (form.ventilationAssistee || 'Oui') : '' },
        { label: 'Contrôlée', valeur: form.ventilationControleeOn ? (form.ventilationControlee || 'Oui') : '' },
        { label: 'PEEP', valeur: form.ventilationPEEPOn ? (form.ventilationPEEP || 'Oui') : '' },
        { label: 'Circuit fermé', valeur: form.ventilationCircuitFermeOn ? (form.ventilationCircuitFerme || 'Oui') : '' },
      ],
    },
  ]

  return (
    <main className="flex flex-col">
      {/* TopAppBar */}
      <header className="sticky top-[calc(4rem+var(--hauteur-alarme,0px))] bg-white/80 backdrop-blur-xl z-30 shrink-0 border-b border-surface-container-highest shadow-sm flex justify-between items-center w-full px-6 py-2">
        <div className="flex items-center gap-6">
          <BackButton />
          <div className="h-10 w-px bg-surface-container-highest"></div>
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-primary uppercase tracking-widest leading-none mb-0.5">Patient en cours</span>
            <h2 className="font-headline font-bold text-lg text-on-surface leading-tight">{patient?.nom || patientNom}{patient?.prenom ? ` ${patient.prenom}` : ''}</h2>
          </div>
          <div className="h-10 w-px bg-surface-container-highest"></div>
          <div className="grid grid-cols-4 gap-x-8 gap-y-1">
            <div><p className="text-[9px] text-on-surface-variant font-semibold uppercase tracking-tighter">N° Dossier</p><p className="font-label text-xs font-bold text-on-surface">{formaterIdDossier(patient?.idDossier) ? `#${formaterIdDossier(patient?.idDossier)}` : '—'}</p></div>
            <div><p className="text-[9px] text-on-surface-variant font-semibold uppercase tracking-tighter">Âge / Sexe</p><p className="font-label text-xs font-bold text-on-surface">{patient?.dateNaissance ? `${Math.max(0, Math.floor((Date.now() - new Date(patient.dateNaissance).getTime()) / (365.25 * 24 * 60 * 60 * 1000)))} ans` : '—'} / {patient?.sexe || '—'}</p></div>
            <div><p className="text-[9px] text-on-surface-variant font-semibold uppercase tracking-tighter">Opération</p><p className="font-label text-xs font-bold text-on-surface truncate">{intervention || patient?.libelle || '—'}</p></div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <PasserButton onClick={restaurerBrouillon} disabled={!brouillonTrouve} />
          <div className="px-3 py-1.5 rounded-full flex items-center gap-2 border bg-tertiary/10 text-tertiary border-tertiary/20">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-tertiary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-tertiary"></span>
            </span>
            <span className="text-[10px] font-extrabold tracking-wider">PROCÉDURE EN COURS</span>
          </div>
          {/* Le dossier s'ouvre en surimpression (VoirDossierButton — composant unique de toute
              l'appli), et non plus par une navigation vers /bloc/dossier-patient/{id}. Deux
              raisons : cette page peut être atteinte sans `patientId` (raccourci du tableau de
              bord, voir RaccourcisBloc), auquel cas l'ancienne navigation menait à
              « /bloc/dossier-patient/ » — une URL sans dossier, donc un bouton qui ne faisait
              rien ; et quitter la page en pleine opération démontait le formulaire per-opératoire
              en cours de saisie. Sans patientId, le bouton ne s'affiche simplement pas. */}
          {/* Pendant l'opération, le dossier s'ouvre sur l'HISTORIQUE et non sur l'observation
              médicale : au bloc, ce qu'on vient vérifier en cours d'intervention, c'est le
              parcours du patient (CPA, vérification veille, actes déjà posés), pas la rédaction
              d'une observation. Les autres écrans gardent l'onglet par défaut. */}
          {/* Prescrire pendant l'opération : même interface que pendant la CPA (27/11/2026). */}
          <button
            type="button"
            onClick={() => setPrescrireOuvert(true)}
            disabled={!patientId}
            className="flex items-center gap-2 rounded-xl bg-[#006A8C] px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-[#005A76] disabled:opacity-50"
          >
            <Icone nom="edit_note" className="text-[18px]" /> Prescrire
          </button>
          <VoirDossierButton
            patientId={patientId}
            variant="icon"
            chuId={patient?.chuId}
            initialTab="historique"
          />
          <PrescriptionCpaModal
            open={prescrireOuvert}
            onClose={() => setPrescrireOuvert(false)}
            patientId={patientId || patient?.id || ''}
            titre="Prescrire pendant l'opération"
            serviceDestOverride={
              patient?.serviceOrigineId && patient?.serviceOrigine
                ? { serviceId: patient.serviceOrigineId, serviceName: patient.serviceOrigine }
                : undefined
            }
          />
        </div>
      </header>

      <ErreurChargementBanner visible={erreurPatient} onRecharger={chargerPatient} />

      {/* Body : colonne gauche scrollable (anesthésiste uniquement) + colonne droite fixe
          (boutons de chronologie, ne défile jamais avec la page) — l'IBODE ne voit que les
          boutons, aucun formulaire clinique ni checklist. */}
      <div className="flex items-start gap-6 p-6">
        {estAnesthesiste && (
        <div className="flex-1 min-w-0 flex flex-col gap-6">
        <div className="space-y-6">
        {/* Section 1: APPORTS */}
        <section className="bg-white rounded-xl shadow-sm border border-surface-container-highest overflow-hidden">
          <div className="bg-emerald-50 px-6 py-3 border-b border-emerald-100 flex items-center gap-2">
            <Icone nom="input" className="text-emerald-600 text-xl" />
            <h3 className="font-headline font-bold text-emerald-900 uppercase tracking-wide text-sm">Apports (entrées)</h3>
          </div>
          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2"><label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider">PERFUSIONS</label><textarea className="w-full bg-surface-container-lowest border border-[#E2E8F0] rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none" rows={3} placeholder="Saisir les détails..." value={form.perfusions} onChange={e => setForm({...form, perfusions: e.target.value})}></textarea></div>
            <div className="space-y-2"><label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider">TRANSFUSIONS</label><textarea className="w-full bg-surface-container-lowest border border-[#E2E8F0] rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none" rows={3} placeholder="Saisir les détails..." value={form.transfusions} onChange={e => setForm({...form, transfusions: e.target.value})}></textarea></div>
          </div>
        </section>

        {/* Section 2: SORTIES */}
        <section className="bg-white rounded-xl shadow-sm border border-surface-container-highest overflow-hidden">
          <div className="bg-amber-50 px-6 py-3 border-b border-amber-100 flex items-center gap-2">
            <Icone nom="output" className="text-amber-600 text-xl" />
            <h3 className="font-headline font-bold text-amber-900 uppercase tracking-wide text-sm">Sorties</h3>
          </div>
          <div className="p-6"><div className="space-y-2"><label className="block text-xs font-bold text-on-surface-variant uppercase tracking-wider">JOURNAL DES SORTIES</label><textarea className="w-full bg-surface-container-lowest border border-[#E2E8F0] rounded-xl p-4 text-sm focus:ring-2 focus:ring-amber-500 outline-none" rows={4} placeholder="Quantifier et décrire..." value={form.journalSorties} onChange={e => setForm({...form, journalSorties: e.target.value})}></textarea></div></div>
        </section>

        {/* Section 3: SURVEILLANCE DES CONSTANTES */}
        <SurveillancePanel patientId={patientId} activiteId={activiteId} />

        {/* Section 4: VENTILATION */}
        <section className="bg-white rounded-xl shadow-sm border border-surface-container-highest overflow-hidden">
          <div className="bg-blue-50 px-6 py-3 border-b border-blue-100 flex items-center gap-2">
            <Icone nom="ventilator" className="text-blue-600 text-xl" />
            <h3 className="font-headline font-bold text-blue-900 uppercase tracking-wide text-sm">Ventilation</h3>
          </div>
          <div className="p-6"><div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { key: 'intubationOT', label: 'Intub. Orotrachéale (IOT)', icone: 'air' },
              { key: 'sArme', label: 'Intub. Nasotrachéale (INT)', icone: 'health_and_safety' },
              { key: 'masqueLarynge', label: 'Masque Laryngé (M.Laryngé)', icone: 'masks' }
            ].map(item => {
              const actif = form[item.key as keyof typeof form] as boolean
              return (
                <label key={item.key} className={`relative flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  actif ? 'bg-blue-50 border-blue-400 shadow-sm' : 'bg-background border-surface-container-highest hover:border-outline-variant'
                }`}>
                  <input
                    className="sr-only"
                    type="checkbox"
                    checked={actif}
                    onChange={e => { const coche = e.target.checked; setForm(f => ({...f, [item.key]: coche})) }}
                  />
                  <Icone nom={actif ? 'check_circle' : item.icone} className={`text-2xl ${actif ? 'text-blue-600' : 'text-on-surface-variant/50'}`} style={actif ? { fontVariationSettings: "'FILL' 1" } : undefined} />
                  <span className={`text-xs font-bold uppercase ${actif ? 'text-blue-900' : 'text-on-surface'}`}>{item.label}</span>
                </label>
              )
            })}
          </div></div>
        </section>

        {/* Section 5: OPTIONS DE VENTILATION */}
        <section className="bg-white rounded-xl shadow-sm border border-surface-container-highest overflow-hidden">
          <div className="bg-blue-50 px-6 py-3 border-b border-blue-100 flex items-center gap-2">
            <Icone nom="settings_input_component" className="text-blue-600 text-xl" />
            <h3 className="font-headline font-bold text-blue-900 uppercase tracking-wide text-sm">Options de ventilation</h3>
          </div>
          <div className="p-6"><div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {[
              { label: 'Spontanée', key: 'ventilationSpontanee', onKey: 'ventilationSpontaneeOn' },
              { label: 'Assistée', key: 'ventilationAssistee', onKey: 'ventilationAssisteeOn' },
              { label: 'Contrôlée', key: 'ventilationControlee', onKey: 'ventilationControleeOn' },
              { label: 'PEEP', key: 'ventilationPEEP', onKey: 'ventilationPEEPOn' },
              { label: 'Circuit fermé', key: 'ventilationCircuitFerme', onKey: 'ventilationCircuitFermeOn' },
            ].map(item => {
              const actif = form[item.onKey as keyof typeof form] as boolean
              return (
                <div key={item.key} className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setForm(f => ({...f, [item.onKey]: !actif}))}
                    className={`flex flex-col items-center justify-center gap-1 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                      actif ? 'bg-blue-50 border-blue-400 shadow-sm' : 'bg-background border-surface-container-highest hover:border-outline-variant'
                    }`}
                  >
                    <Icone nom={actif ? 'check_circle' : 'radio_button_unchecked'} className={`text-xl ${actif ? 'text-blue-600' : 'text-on-surface-variant/50'}`} style={actif ? { fontVariationSettings: "'FILL' 1" } : undefined} />
                    <span className={`text-[11px] font-bold uppercase tracking-wide ${actif ? 'text-blue-900' : 'text-on-surface'}`}>{item.label}</span>
                  </button>
                  {actif && (
                    <input
                      className="w-full h-9 px-3 bg-surface-container-lowest border border-[#E2E8F0] rounded-xl text-xs focus:ring-2 focus:ring-[#006A8C]/20 outline-none"
                      placeholder="Détail (optionnel)..."
                      type="text"
                      value={form[item.key as keyof typeof form] as string}
                      onChange={e => setForm({...form, [item.key]: e.target.value})}
                    />
                  )}
                </div>
              )
            })}
          </div></div>
        </section>

        </div>

        {/* VALIDER */}
        <div className="flex justify-end shrink-0">
          <button
            onClick={() => setShowRecap(true)}
            disabled={loading || !activiteId}
            className="bg-gradient-to-r from-primary to-primary-container text-white px-8 py-4 rounded-xl font-headline font-extrabold shadow-lg shadow-primary/30 hover:shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center gap-3 disabled:opacity-50"
          >
            <Icone nom="save" />
            {loading ? 'ENREGISTREMENT...' : 'VALIDER'}
          </button>
        </div>
        </div>
        )}

        {/* Colonne des boutons de chronologie + historique : largeur fixe pour l'anesthésiste
            (à côté du formulaire clinique), pleine largeur pour l'IBODE (seul contenu de l'écran). */}
        <div className={estAnesthesiste ? 'w-[420px] shrink-0 h-full' : 'flex-1 min-w-0 h-full max-w-2xl mx-auto'}>
          <MomentsTimeline patientId={patientId} />
        </div>
      </div>

      <ConfirmationRecapModal
        open={showRecap}
        titre="Activité per-opératoire"
        sousTitre="Apports, sorties et ventilation — relisez avant de confirmer"
        sections={sectionsRecap}
        onAnnuler={() => setShowRecap(false)}
        onConfirmer={handleSubmit}
        confirmEnCours={loading}
        labelConfirmer="Confirmer et enregistrer"
      />
    </main>
  )
}
