import { useState } from "react"
import { RotateCcw, Sparkles } from "lucide-react"
import { MButton, MCard, MCardHeader, MDialog } from "@/components/mira/mira"
import { toast } from "@/components/mira/toast-manager"
import { ApiError } from "@/lib/api/client"
import { resetRecoPreferences } from "@/lib/api/reco"

/** Compte : explication du fil « Pour toi » et réinitialisation des préférences apprises. */
export function RecoSettingsCard({ className }: { className?: string }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  async function handleReset() {
    setBusy(true)
    try {
      await resetRecoPreferences()
      setOpen(false)
      toast.add({ title: "Préférences réinitialisées", description: "Ton fil « Pour toi » repart de zéro.", type: "success" })
    } catch (err) {
      toast.add({
        title: "Erreur",
        description: err instanceof ApiError ? err.message : "Impossible de réinitialiser tes préférences",
        type: "error",
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <MCard className={className}>
      <MCardHeader
        title="Fil « Pour toi »"
        subtitle="Le classement apprend de tes réactions et de ton temps de lecture, sur nos propres serveurs."
      />
      <ul className="mt-5 flex flex-col gap-2.5 text-[14px] leading-snug text-m-body">
        <li className="flex gap-2.5">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-m-name" />
          Touche le badge « Pour toi » ou « Découverte » d’un article pour savoir pourquoi il t’est proposé.
        </li>
        <li className="flex gap-2.5">
          <RotateCcw className="mt-0.5 size-4 shrink-0 text-m-soft" />
          La réinitialisation efface ce que le fil a appris de toi. Tes flux, favoris et notes ne changent pas.
        </li>
      </ul>
      <div className="mt-auto pt-6">
        <MButton variant="white" onClick={() => setOpen(true)}>
          Réinitialiser mes préférences
        </MButton>
      </div>

      <MDialog
        open={open}
        onOpenChange={setOpen}
        title="Réinitialiser tes préférences ?"
        description="Ton fil « Pour toi » oubliera tes réactions et tes lectures passées, puis réapprendra au fil de tes prochaines lectures."
        footer={
          <>
            <MButton variant="light" onClick={() => setOpen(false)} disabled={busy}>
              Annuler
            </MButton>
            <MButton onClick={handleReset} disabled={busy}>
              {busy ? "Réinitialisation…" : "Réinitialiser"}
            </MButton>
          </>
        }
      />
    </MCard>
  )
}
