import type { User } from "@/lib/api/types"
import { cn } from "@/lib/utils"
import { initiales, teinte } from "./teintes"

/** Photo de profil, ou initiales sur une des trois teintes. */
export function Avatar({ user, taille = 88, className }: { user: Pick<User, "pseudo" | "avatar">; taille?: number; className?: string }) {
  if (user.avatar) {
    return <img src={user.avatar} alt="" className={cn("shrink-0 rounded-full bg-champ object-cover", className)} style={{ width: taille, height: taille }} />
  }
  return (
    <span
      aria-hidden
      className={cn("flex shrink-0 items-center justify-center rounded-full font-semibold", teinte(user.pseudo), className)}
      style={{ width: taille, height: taille, fontSize: taille * 0.32 }}
    >
      {initiales(user.pseudo)}
    </span>
  )
}
