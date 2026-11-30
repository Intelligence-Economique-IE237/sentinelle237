import { cn } from "@/lib/utils"

/** Logo officiel + nom de l'application. */
export function BrandMark({ size = "md", className }: { size?: "md" | "lg"; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-[9px] bg-white shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]",
          size === "lg" ? "size-9" : "size-[30px]"
        )}
      >
        <img src="/icons/logo-mark.png" alt="" className={size === "lg" ? "h-6" : "h-5"} />
      </span>
      <span className={cn("truncate leading-none font-bold tracking-[-0.02em]", size === "lg" ? "text-[21px]" : "text-[19px]")}>
        sentinelle<span className="text-m-soft">237</span>
      </span>
    </span>
  )
}
