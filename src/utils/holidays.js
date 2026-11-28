// src/utils/holidays.js
//
// Festivos nacionales y autonómicos (API pública date.nager.at) y festivos
// locales añadidos a mano por el usuario.
//
// La API se consulta solo por país y año; el filtro por comunidad autónoma
// se hace en el dispositivo, así que la comunidad elegida no sale del móvil.

// Comunidades y ciudades autónomas (códigos ISO 3166-2, los que usa la API)
export const REGIONS = [
  { code: 'ES-AN', name: 'Andalucía' },
  { code: 'ES-AR', name: 'Aragón' },
  { code: 'ES-AS', name: 'Asturias' },
  { code: 'ES-IB', name: 'Baleares' },
  { code: 'ES-CN', name: 'Canarias' },
  { code: 'ES-CB', name: 'Cantabria' },
  { code: 'ES-CL', name: 'Castilla y León' },
  { code: 'ES-CM', name: 'Castilla-La Mancha' },
  { code: 'ES-CT', name: 'Cataluña' },
  { code: 'ES-CE', name: 'Ceuta' },
  { code: 'ES-EX', name: 'Extremadura' },
  { code: 'ES-GA', name: 'Galicia' },
  { code: 'ES-RI', name: 'La Rioja' },
  { code: 'ES-MD', name: 'Madrid' },
  { code: 'ES-ML', name: 'Melilla' },
  { code: 'ES-MC', name: 'Murcia' },
  { code: 'ES-NC', name: 'Navarra' },
  { code: 'ES-PV', name: 'País Vasco' },
  { code: 'ES-VC', name: 'Comunidad Valenciana' }
]

export const regionName = code => REGIONS.find(r => r.code === code)?.name

/**
 * Festivos de un país y año. Devuelve
 *   [{ date: 'yyyy-MM-dd', name, global: boolean, counties: string[] | null }]
 * Lanza un error si la petición falla.
 */
export async function fetchHolidays(countryCode = 'ES', year = new Date().getFullYear()) {
  const res = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/${countryCode}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (!Array.isArray(data)) return []
  return data
    .filter(h => h && typeof h.date === 'string')
    .map(h => ({
      date:     h.date,
      name:     h.localName || h.name || 'Festivo',
      global:   h.global !== false,
      counties: Array.isArray(h.counties) ? h.counties : null
    }))
}

/**
 * Festivos que aplican: nacionales + los de la comunidad elegida + locales.
 * @param {{[year]: Array}} cache festivos descargados por año
 * @param {string|null} region código de comunidad (p. ej. 'ES-MD')
 * @param {Array<{date, name}>} custom festivos locales
 * @returns {Array<{date, name, kind: 'nacional'|'autonómico'|'local'}>} ordenados por fecha
 */
export function selectHolidays(cache = {}, region = null, custom = []) {
  const byDate = new Map()
  for (const list of Object.values(cache || {})) {
    for (const h of Array.isArray(list) ? list : []) {
      // Formato antiguo de la caché (solo fechas nacionales)
      if (typeof h === 'string') { byDate.set(h, { date: h, name: 'Festivo', kind: 'nacional' }); continue }
      if (h.global) byDate.set(h.date, { date: h.date, name: h.name, kind: 'nacional' })
      else if (region && h.counties?.includes(region) && !byDate.has(h.date)) {
        byDate.set(h.date, { date: h.date, name: h.name, kind: 'autonómico' })
      }
    }
  }
  for (const h of Array.isArray(custom) ? custom : []) {
    if (h?.date && !byDate.has(h.date)) byDate.set(h.date, { date: h.date, name: h.name || 'Festivo local', kind: 'local' })
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}
