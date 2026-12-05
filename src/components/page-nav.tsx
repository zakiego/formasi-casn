import { ArrowLeftIcon, ArrowUpIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { back } from "@/lib/router"

/** Back to the previous page, plus a jump up to the parent level. */
export function PageNav({ parent }: { parent: { href: string; label: string } }) {
  return (
    <nav aria-label="Navigasi halaman" className="flex min-w-0 items-center gap-2">
      <Button variant="ghost" size="sm" className="-ml-2.5" onClick={() => back(parent.href)}>
        <ArrowLeftIcon data-icon="inline-start" />
        Kembali
      </Button>
      <Button variant="outline" size="sm" className="min-w-0" render={<a href={parent.href} />} aria-label={`Naik ke ${parent.label}`}>
        <ArrowUpIcon data-icon="inline-start" />
        <span className="truncate">{parent.label}</span>
      </Button>
    </nav>
  )
}
