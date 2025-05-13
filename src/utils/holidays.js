// src/utils/holidays.js

/**
 * Devuelve un array de cadenas ISO "yyyy-MM-dd" con los festivos
 * para el país y año indicados. Si hay error, devuelve [].
 */
export async function fetchHolidays(
    countryCode = 'ES',
    year = new Date().getFullYear()
  ) {
    try {
      const res = await fetch(
        `https://date.nager.at/api/v3/PublicHolidays/${year}/${countryCode}`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      // data debe ser un array de objetos con { date: "YYYY-MM-DD", … }
      if (!Array.isArray(data)) return [];
      return data.map(h => h.date);
    } catch (e) {
      console.error('Error cargando festivos', e);
      return [];
    }
  }
  