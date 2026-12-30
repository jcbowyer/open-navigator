import { describe, expect, it } from 'vitest'
import { choiceKey, choiceLabel, choiceQuery, clipCount, LIST_START, markWords, placeIn, playAllLabel, readChoice, reelKey, reelWheel, WHEEL_COOLDOWN_MS, WHEEL_MIN_DELTA } from './reelChoice'

const read = (search: string) => readChoice(new URLSearchParams(search))

describe('the choice in the address (#5589)', () => {
  it('reads each of the five, and asks the API for the same thing', () => {
    expect(choiceQuery(read('theme=Zoning+and+Land+Use')!)).toEqual({ theme: 'Zoning and Land Use' })
    expect(choiceQuery(read('place=mobile_0150000')!)).toEqual({ place: 'mobile_0150000' })
    expect(choiceQuery(read('state=AL')!)).toEqual({ state: 'AL' })
    expect(choiceQuery(read('meeting=82248')!)).toEqual({ meeting: 82248 })
    expect(choiceQuery(read('q=+water+main+')!)).toEqual({ q: 'water main' })
  })
  it('has one on at a time, and leaves the addresses Reels always had alone', () => {
    expect(read('theme=Parks&place=mobile_0150000')).toEqual({ kind: 'place', value: 'mobile_0150000' })
    for (const old of ['', 'tab=following', 'map=topics', 'reel=d1']) expect(read(old)).toBeNull()
  })
  it('ignores a value the API would refuse', () => {
    for (const bad of ['state=al', 'state=Alabama', 'meeting=0', 'meeting=x', 'meeting=2147483648', 'q=a', `q=${'x'.repeat(81)}`, 'theme=', 'place=']) expect(read(bad)).toBeNull()
  })
  it('is not a town picked in the header, as this page’s address had it before', () => {
    expect(read('tab=following&state=AL&city=Tuscaloosa')).toBeNull()
    expect(read('theme=Parks&state=AL&city=Tuscaloosa')).toEqual({ kind: 'theme', value: 'Parks' })
  })
  it('names what is on: a place and a meeting by their own clips, never by their id', () => {
    const first = { place: 'Testville, AL', date: '2026-01-02' }
    const name = (search: string, clip?: typeof first) => choiceLabel(read(search)!, clip)
    expect(name('theme=Zoning+and+Land+Use')).toEqual({ kind: 'Topic', name: 'Zoning and land use' })
    expect(name('state=AL')).toEqual({ kind: 'State', name: 'Alabama' })
    expect(name('q=park')).toEqual({ kind: 'Search', name: '“park”' })
    expect(name('place=testville_1', first)).toEqual({ kind: 'Place', name: 'Testville, AL' })
    expect(name('meeting=5', first)).toEqual({ kind: 'Meeting', name: 'Testville, AL · Jan 2, 2026' })
    expect(name('place=testville_1').name).toBeNull()
    expect(name('meeting=5').name).toBeNull()
  })
  it('keeps two lists apart, and writes counts the same way', () => {
    expect(choiceKey({ kind: 'state', value: 'AL' })).not.toBe(choiceKey({ kind: 'q', value: 'AL' }))
    expect([clipCount(1), clipCount(2325), playAllLabel(1200)]).toEqual(['1 clip', '2,325 clips', 'Play all 1,200'])
  })
})

describe('the reader’s place in a list', () => {
  const list = ['a', 'b', 'c'].map((id) => ({ id }))
  it('is the clip they were on, wherever it now stands', () => {
    expect(placeIn(list, { index: 0, id: 'c', picked: [] }, false)).toBe(2)
    expect(placeIn(list, LIST_START, false)).toBe(0)
  })
  it('is the next clip when theirs was skipped', () => {
    expect(placeIn(list.slice(1), { index: 0, id: 'a', picked: [] }, false)).toBe(0)
  })
  it('goes past the last clip only in a chosen list, which has an end', () => {
    const after = { index: 3, id: null, picked: [] }
    expect(placeIn(list, after, true)).toBe(3)
    expect(placeIn(list, after, false)).toBe(2)
  })
})

describe('the words marked', () => {
  // The same rule as tests/test_api_reels_choice_5589.py: a clip the API finds has its words marked here.
  it('marks five letters or more anywhere, fewer where a word starts, one letter only on its own', () => {
    expect(markWords('Stormwater rezoning', 'water zoning')).toBe('Storm<mark>water</mark> re<mark>zoning</mark>')
    expect(markWords('Current rent', 'rent')).toBe('Current <mark>rent</mark>')
    expect(markWords('Plan C, city', 'c')).toBe('Plan <mark>C</mark>, city')
  })
  it('marks a place typed with its comma, and nothing for signs alone', () => {
    expect(markWords('Testville, AL', 'testville, al')).toBe('<mark>Testville</mark>, <mark>AL</mark>')
    expect(markWords('Testville, AL', '(.*)')).toBe('Testville, AL')
  })
})

describe('the keys (#5589)', () => {
  const on = (tag: string) => ({ closest: (selector: string) => (selector.split(', ').some((s) => s === tag) ? {} : null) })
  const press = (key: string, tag = 'main', held = {}) => reelKey({ key, ctrlKey: false, metaKey: false, altKey: false, target: on(tag), ...held })
  it('M is the Topic map, Space plays, and arrows or Page Up/Down change the clip', () => {
    expect(['m', 'M', ' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'x'].map((k) => press(k))).toEqual([
      'map',
      'map',
      'play',
      'next',
      'previous',
      'next',
      'previous',
      null,
    ])
  })
  it('does nothing while the reader types in a field', () => {
    for (const field of ['input', 'textarea', 'select', '[contenteditable="true"]']) {
      for (const key of ['m', ' ', 'ArrowDown', 'PageDown', 'PageUp']) expect(press(key, field)).toBeNull()
    }
  })
  it('leaves Space to a button in focus, and M to the browser’s own shortcuts', () => {
    expect(press(' ', 'button')).toBeNull()
    // Space doesn't press a link: after a press on "National" it still plays the clip.
    expect(press(' ', 'a')).toBe('play')
    expect(press('m', 'button')).toBe('map')
    expect(press('m', 'main', { ctrlKey: true })).toBeNull()
  })
  it('opens the map once, however long M is held', () => {
    expect(press('m', 'main', { repeat: true })).toBeNull()
    expect(press('ArrowDown', 'main', { repeat: true })).toBe('next')
    expect(press('PageDown', 'main', { repeat: true })).toBe('next')
  })
})

describe('desktop wheel scroll (#5643)', () => {
  const on = (tag: string) => ({ closest: (selector: string) => (selector.split(', ').some((s) => s === tag) ? {} : null) })
  const spin = (over: Partial<{ deltaX: number; deltaY: number; deltaMode: number; ctrlKey: boolean; metaKey: boolean; tag: string }> = {}, last = 0, now = 1000) =>
    reelWheel(
      {
        deltaX: over.deltaX ?? 0,
        deltaY: over.deltaY ?? 60,
        deltaMode: over.deltaMode ?? 0,
        ctrlKey: over.ctrlKey ?? false,
        metaKey: over.metaKey ?? false,
        target: on(over.tag ?? 'main'),
      },
      last,
      now,
    )

  it('steps next on scroll down and previous on scroll up, including line-mode wheels', () => {
    expect(spin({ deltaY: WHEEL_MIN_DELTA })).toBe('next')
    expect(spin({ deltaY: -WHEEL_MIN_DELTA })).toBe('previous')
    expect(spin({ deltaY: 1, deltaMode: 1 })).toBe('next')
    expect(spin({ deltaY: -1, deltaMode: 1 })).toBe('previous')
  })

  it('absorbs small jitter, horizontal swipes, pinch-zoom, and trackpad inertia within cooldown', () => {
    expect(spin({ deltaY: WHEEL_MIN_DELTA - 1 })).toBeNull()
    expect(spin({ deltaX: 80, deltaY: 40 })).toBeNull()
    expect(spin({ deltaY: 80, ctrlKey: true })).toBeNull()
    expect(spin({ deltaY: 80, metaKey: true })).toBeNull()
    expect(spin({ deltaY: 80 }, 1000, 1000 + WHEEL_COOLDOWN_MS - 1)).toBeNull()
    expect(spin({ deltaY: 80 }, 1000, 1000 + WHEEL_COOLDOWN_MS)).toBe('next')
  })

  it('leaves scrolling inside MeetingPanel, dialogs, and fields untouched', () => {
    for (const tag of ['[data-testid="meeting-panel"]', '[data-testid="panel-list"]', '[role="dialog"]', 'input', 'textarea', 'select']) {
      expect(spin({ deltaY: 100, tag })).toBeNull()
    }
  })
})

