// src/utils/swaps.js
//
// Intercambio de turnos con compañeros: «hice el turno de Ana» o «Ana hizo
// el mío». La app lleva quién debe turnos a quién. No cambia la nómina: el
// turno que haces se apunta como cualquier otro.
//
// Se guardan como [{ id, day: 'yyyy-MM-dd', person, direction, note?, settled? }]
//   direction 'covered': hice su turno (me debe uno)
//             'covered-me': hizo el mío (le debo uno)

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
export const DIRECTIONS = ['covered', 'covered-me']

/** Limpia los datos guardados o de una copia. */
export function sanitizeSwaps(raw) {
  return (Array.isArray(raw) ? raw : [])
    .filter(s => s && typeof s.id === 'string' && DAY_RE.test(s.day) && typeof s.person === 'string' && s.person.trim() && DIRECTIONS.includes(s.direction))
    .map(s => ({
      id: s.id,
      day: s.day,
      person: s.person.trim(),
      direction: s.direction,
      ...(s.note ? { note: String(s.note) } : {}),
      ...(s.settled ? { settled: true } : {})
    }))
}

const key = name => name.trim().toLocaleLowerCase()

/**
 * Saldo con cada compañero (solo cambios sin saldar).
 * balance > 0: te debe turnos; < 0: le debes.
 * @returns {Array<{ person, owedToMe, iOwe, balance }>} los que no están a cero primero
 */
export function swapBalances(swaps) {
  const map = new Map()
  for (const s of swaps || []) {
    if (s.settled) continue
    const k = key(s.person)
    const b = map.get(k) || { person: s.person, owedToMe: 0, iOwe: 0, balance: 0 }
    if (s.direction === 'covered') b.owedToMe += 1
    else b.iOwe += 1
    b.balance = b.owedToMe - b.iOwe
    map.set(k, b)
  }
  return [...map.values()].sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance) || a.person.localeCompare(b.person))
}

/** Marca como saldados todos los cambios con una persona. */
export function settleWith(swaps, person) {
  const k = key(person)
  return (swaps || []).map(s => (key(s.person) === k && !s.settled ? { ...s, settled: true } : s))
}

/** Nombres usados, del más reciente al más antiguo, sin repetir. */
export function knownPeople(swaps, limit = 6) {
  const seen = new Set(), out = []
  for (const s of [...(swaps || [])].sort((a, b) => b.day.localeCompare(a.day))) {
    const k = key(s.person)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(s.person)
    if (out.length >= limit) break
  }
  return out
}
