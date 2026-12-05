import { useMemo } from "react"

import { Field, FieldLabel } from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { useMajor, useOnlyMine } from "@/lib/store"
import { majorLabel, matchesMajor, type Dataset, type Formasi } from "@/lib/formasi"

/** Rows narrowed to the saved jurusan when the person keeps that filter on. */
export function useScopedRows(data: Dataset): Formasi[] {
  const [major] = useMajor()
  const [onlyMine] = useOnlyMine()
  return useMemo(() => (major != null && onlyMine ? data.rows.filter((r) => matchesMajor(r, major)) : data.rows), [data, major, onlyMine])
}

export function MineSwitch({ data }: { data: Dataset }) {
  const [major] = useMajor()
  const [onlyMine, setOnlyMine] = useOnlyMine()
  if (major == null) return null
  return (
    <Field orientation="horizontal" className="w-auto">
      <Switch id="only-mine" checked={onlyMine} onCheckedChange={(c) => setOnlyMine(!!c)} />
      <FieldLabel htmlFor="only-mine" className="max-w-56 truncate font-normal text-muted-foreground">
        Hanya {majorLabel(data.majors[major])}
      </FieldLabel>
    </Field>
  )
}

export function sum(rows: Formasi[]) {
  return rows.reduce((s, r) => s + r.seats, 0)
}

export function payRange(rows: Formasi[]): [number | null, number | null] {
  let lo = Infinity
  let hi = 0
  for (const r of rows) {
    if (r.payMin) lo = Math.min(lo, r.payMin)
    if (r.payMax) hi = Math.max(hi, r.payMax)
  }
  return [lo === Infinity ? null : lo, hi || null]
}
