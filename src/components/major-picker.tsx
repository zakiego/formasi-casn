import { useMemo } from "react"

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import { majorLabel, type Dataset } from "@/lib/formasi"

type Item = { value: string; label: string }

const LIMIT = 80

export function MajorPicker({
  data,
  value,
  onChange,
  id,
  placeholder = "Cari jurusan, mis. S-1 Keperawatan…",
  className,
}: {
  data: Dataset
  value: number | null
  onChange: (major: number | null) => void
  id?: string
  placeholder?: string
  className?: string
}) {
  const items = useMemo<Item[]>(
    () => data.majors.map((m, i) => ({ value: String(i), label: majorLabel(m) })),
    [data]
  )

  return (
    <Combobox
      items={items}
      value={value == null ? null : String(value)}
      onValueChange={(next) => onChange(next == null ? null : Number(next))}
      itemToLabel={(v) => items[Number(v)]?.label ?? ""}
      autoHighlight
      // Always a popover: the picker already sits inside a Popover, and the
      // small-screen sheet breaks there (empty field, half-width list).
      presentation="popover"
    >
      <ComboboxInput id={id} aria-label="Jurusan" placeholder={placeholder} showClear={value != null} className={className} />
      <ComboboxContent>
        <ComboboxEmpty>Jurusan tidak ditemukan</ComboboxEmpty>
        <ComboboxList>
          {(item: Item, index: number) =>
            index < LIMIT ? (
              <ComboboxItem key={item.value} value={item.value} label={item.label}>
                {item.label}
              </ComboboxItem>
            ) : null
          }
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
