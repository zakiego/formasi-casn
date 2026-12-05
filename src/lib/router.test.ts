import { beforeEach, expect, test } from "vitest"

import { closeParam, go, openParam } from "./router"

/** jsdom fires popstate after history.back() on a later task. */
const popped = () => new Promise<void>((resolve) => window.addEventListener("popstate", () => resolve(), { once: true }))

beforeEach(() => {
  history.replaceState(null, "", "/gaji")
})

test("opening a panel adds a history entry, so Back closes it", async () => {
  const before = history.length
  openParam("f", "12")
  expect(location.search).toBe("?f=12")
  expect(history.length).toBe(before + 1)

  const done = popped()
  closeParam("f")
  await done
  expect(location.pathname + location.search).toBe("/gaji")
})

test("changing an open panel replaces its entry", () => {
  openParam("f", "12")
  const length = history.length
  openParam("f", "13")
  expect(location.search).toBe("?f=13")
  expect(history.length).toBe(length)
})

test("a page opened with the panel drops the param on close", () => {
  history.replaceState(null, "", "/gaji?f=12&urut=kursi")
  closeParam("f")
  expect(location.search).toBe("?urut=kursi")
})

test("a link opened from the panel keeps the panel one Back away", async () => {
  openParam("f", "12")
  go("/peta/maluku")
  const done = popped()
  history.back()
  await done
  expect(location.pathname + location.search).toBe("/gaji?f=12")
})
