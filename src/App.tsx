import { AppShell } from "@/components/app-shell"
import { FormasiDetail, useIsDesktop } from "@/components/formasi-detail"
import { ListSkeleton } from "@/components/shell"
import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Skeleton } from "@/components/ui/skeleton"
import { Toaster } from "@/components/ui/toast"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { GajiFeature } from "@/features/gaji"
import { Home } from "@/features/home"
import { InstansiFeature } from "@/features/instansi"
import { JurusanFeature } from "@/features/jurusan"
import { MapFeature } from "@/features/map"
import { OnboardingFeature } from "@/features/onboarding"
import { PendidikanFeature } from "@/features/pendidikan"
import { SavedFeature } from "@/features/saved"
import { SearchFeature } from "@/features/search"
import { SwipeFeature } from "@/features/swipe"
import { agencyFromSlug, useFormasi, type Dataset } from "@/lib/formasi"
import { usePageMeta } from "@/lib/page-meta"
import { useLinkInterception, useRoute, useScrollTopOnPath, type Route } from "@/lib/router"
import { useMajor } from "@/lib/store"

function Screen({ data, route }: { data: Dataset; route: Route }) {
  const [first] = route.segments
  switch (first) {
    case "peta":
      return <MapFeature data={data} segments={route.segments} />
    case "jurusan":
      return <JurusanFeature data={data} />
    case "pendidikan":
      return <PendidikanFeature data={data} segments={route.segments} />
    case "cari":
      return <SearchFeature data={data} initial={route.query.get("q") ?? ""} />
    case "instansi":
      return <InstansiFeature data={data} agency={route.segments[1] ? agencyFromSlug(data, route.segments[1]) : null} title={route.query.get("t")} />
    case "gaji":
      return <GajiFeature data={data} />
    case "geser":
      return <SwipeFeature data={data} />
    case "incaran":
      return <SavedFeature data={data} />
    case "mulai":
      return <OnboardingFeature data={data} segments={route.segments} />
    default:
      return <Home data={data} />
  }
}

const FIXTURES = [
  { value: "demo", label: "Demo data" },
  { value: "worst", label: "Worst case" },
  { value: "empty", label: "Empty" },
  { value: "one", label: "One" },
]

function FixtureToggle() {
  const current = new URLSearchParams(location.search).get("data") ?? "demo"
  return (
    <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full border bg-background/95 p-1 shadow-lg md:bottom-4">
      <ToggleGroup
        value={[current]}
        onValueChange={(v) => {
          const next = (v as string[])[0]
          if (!next) return
          const url = new URL(location.href)
          if (next === "demo") url.searchParams.delete("data")
          else url.searchParams.set("data", next)
          location.replace(url.toString())
        }}
        size="sm"
        aria-label="Data uji"
      >
        {FIXTURES.map((f) => (
          <ToggleGroupItem key={f.value} value={f.value} className="rounded-full text-xs">
            {f.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

function Loading() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10">
      <Skeleton className="h-12 w-3/4 max-w-xl" />
      <Skeleton className="aspect-[8/3] w-full rounded-xl" />
      <ListSkeleton count={3} />
    </div>
  )
}

export function App() {
  const state = useFormasi()
  const route = useRoute()
  useScrollTopOnPath(route.path)
  const data = state.status === "ready" ? state.data : null
  const key = route.query.get("f")
  const detail = data && key != null ? (data.rows[Number(key)] ?? null) : null
  const [major] = useMajor()
  useLinkInterception()
  usePageMeta(data, route, major, detail)
  const desktop = useIsDesktop()

  return (
    <Toaster side={desktop ? "bottom" : "top"}>
      <AppShell data={data}>
        {state.status === "loading" && <Loading />}
        {state.status === "error" && (
          <Empty className="mx-auto my-16 max-w-md border">
            <EmptyHeader>
              <EmptyTitle>Data formasi gagal dimuat</EmptyTitle>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline" onClick={state.retry}>
                Coba lagi
              </Button>
            </EmptyContent>
          </Empty>
        )}
        {data && data.rows.length === 0 && (
          <Empty className="mx-auto my-16 max-w-md border">
            <EmptyHeader>
              <EmptyTitle>Formasi belum tersedia</EmptyTitle>
            </EmptyHeader>
          </Empty>
        )}
        {data && data.rows.length > 0 && <Screen data={data} route={route} />}
        {data && <FormasiDetail data={data} row={detail} />}
        {import.meta.env.DEV && new URLSearchParams(location.search).has("data") && <FixtureToggle />}
      </AppShell>
    </Toaster>
  )
}

export default App
