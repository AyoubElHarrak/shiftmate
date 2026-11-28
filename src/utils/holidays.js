// src/utils/holidays.js

/**
 * Devuelve un array de cadenas "yyyy-MM-dd" con los festivos nacionales
 * para el país y año indicados (API pública date.nager.at).
 * Los festivos autonómicos/locales (global === false) se excluyen.
 * Si hay error, lanza la excepción para que quien llama decida.
 */
export async function fetchHolidays(
  countryCode = 'ES',
  year = new Date().getFullYear()
) {
  const res = await fetch(
    `https://date.nager.at/api/v3/PublicHolidays/${year}/${countryCode}`
  )
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data = await res.json()
  if (!Array.isArray(data)) return []
  return data.filter(h => h && h.global !== false).map(h => h.date)
}
