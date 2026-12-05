import { useMemo, useState } from "react"
import { XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import { majorLabel, normalize, type Dataset } from "@/lib/formasi"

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
      // Always a popover: the small-screen sheet shows an empty field and a
      // half-width list. Inside a Popover, use MajorMenu instead.
      presentation="popover"
    >
      <ComboboxInput
        id={id}
        aria-label="Jurusan"
        placeholder={placeholder}
        showClear={value != null}
        className={className}
        // With a major picked, the field holds its name. Selecting it on focus lets typing
        // start a new search instead of appending to the name and finding nothing.
        onFocus={(e) => {
          const input = e.currentTarget
          requestAnimationFrame(() => input.select())
        }}
      />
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

// The picker for a popover: the search field and the list share one surface.
// A Combobox there opens a second floating box under the first one.
export function MajorMenu({
  data,
  value: current,
  onChange,
}: {
  data: Dataset
  value: number | null
  onChange: (major: number | null) => void
}) {
  // The menu mounts each time its panel opens, and a pick closes the panel. Holding the
  // value it opened with keeps the closing panel from changing, so the "Hapus jurusan"
  // row doesn't appear and grow it while it fades out.
  const [value] = useState(current)
  const [query, setQuery] = useState("")
  const items = useMemo(
    () => data.majors.map((m, i) => ({ index: i, label: majorLabel(m), search: normalize(majorLabel(m)) })),
    [data]
  )
  const shown = useMemo(() => {
    const q = normalize(query.trim())
    const hits = (q ? items.filter((item) => item.search.includes(q)) : items).slice(0, LIMIT)
    // Keep the current major in view even when it sits past the limit.
    if (!q && value != null && items[value] && !hits.some((item) => item.index === value)) return [items[value], ...hits]
    return hits
  }, [items, query, value])

  return (
    <Command query={query} onQueryChange={setQuery} filter={false} className="size-auto min-h-0 p-0">
      <CommandInput className="text-base md:text-sm" aria-label="Jurusan" placeholder="Cari jurusan…" />
      <CommandList className="max-h-63 min-h-0">
        {shown.length === 0 && <CommandEmpty>Jurusan tidak ditemukan</CommandEmpty>}
        {shown.length > 0 && (
          <CommandGroup>
            {shown.map((item) => (
              <CommandItem key={item.index} value={String(item.index)} data-checked={item.index === value} onSelect={() => onChange(item.index)}>
                {item.label}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
      {value != null && (
        <div className="border-t p-1">
          <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => onChange(null)}>
            <XIcon data-icon="inline-start" />
            Hapus jurusan
          </Button>
        </div>
      )}
    </Command>
  )
}
