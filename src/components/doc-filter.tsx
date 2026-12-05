import { useMemo } from "react"
import { FileCheckIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSeparator, FieldSet } from "@/components/ui/field"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { setParam, useRoute } from "@/lib/router"
import { docScope, EXTRA_DOCS, formatNumber, isOpenToDisabled, type ExtraDoc, type Formasi } from "@/lib/formasi"

/** Clears ?tanpa= and ?disabilitas=. */
export function clearDocFilter() {
  setParam("tanpa", null)
  setParam("disabilitas", null)
}

/**
 * The "Syarat" button: skip formations that ask for a document the person doesn't have,
 * or keep only the ones open to disability. Counts come from `base`, the list before this filter.
 */
export function DocFilter({ base }: { base: Formasi[] }) {
  const { query } = useRoute()
  const scope = docScope(query)
  const counts = useMemo(() => {
    const docs = new Map<ExtraDoc, number>()
    let disabled = 0
    for (const r of base) {
      for (const d of r.extraDocs) docs.set(d, (docs.get(d) ?? 0) + 1)
      if (isOpenToDisabled(r)) disabled++
    }
    return { docs, disabled }
  }, [base])
  const active = scope.skip.length + (scope.disabled ? 1 : 0)

  const setSkip = (doc: ExtraDoc, on: boolean) => {
    const next = new Set(scope.skip)
    if (on) next.add(doc)
    else next.delete(doc)
    setParam("tanpa", EXTRA_DOCS.map((d) => d.value).filter((v) => next.has(v)).join(",") || null)
  }

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" size="sm" />}>
        <FileCheckIcon data-icon="inline-start" />
        Syarat
        {active > 0 && <Badge className="h-4 min-w-4 px-1 tabular-nums">{active}</Badge>}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] gap-4" aria-label="Filter syarat">
        <FieldSet className="gap-3">
          <FieldLegend variant="label">Sembunyikan yang wajib</FieldLegend>
          <FieldGroup className="gap-3">
            {EXTRA_DOCS.map((d) => (
              <Field key={d.value} orientation="horizontal">
                <Checkbox id={`skip-${d.value}`} checked={scope.skip.includes(d.value)} onCheckedChange={(c) => setSkip(d.value, !!c)} />
                <FieldLabel htmlFor={`skip-${d.value}`} className="font-normal">
                  {d.long}
                </FieldLabel>
                <span className="text-xs text-muted-foreground tabular-nums">{formatNumber(counts.docs.get(d.value) ?? 0)}</span>
              </Field>
            ))}
          </FieldGroup>
        </FieldSet>
        <FieldSeparator />
        <Field orientation="horizontal">
          <Switch id="open-disabled" checked={scope.disabled} onCheckedChange={(c) => setParam("disabilitas", c ? "1" : null)} />
          <FieldLabel htmlFor="open-disabled" className="font-normal">
            Hanya yang terbuka untuk disabilitas
          </FieldLabel>
          <span className="text-xs text-muted-foreground tabular-nums">{formatNumber(counts.disabled)}</span>
        </Field>
        {active > 0 && (
          <Button variant="ghost" size="sm" className="self-start" onClick={clearDocFilter}>
            Hapus filter syarat
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}
