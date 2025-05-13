import { parseISO, differenceInMinutes, isWeekend, format } from 'date-fns'

// Puedes importar tus festivos desde un JSON o definirlos aquí directamente
const holidays = [
  '2025-01-01',
  '2025-04-10',
  '2025-05-01',
  '2025-08-15',
  '2025-10-12',
  '2025-12-25'
]

export default class PayrollEngine {
  constructor({ baseRate, dailyHours, bonuses }) {
    this.baseRate = parseFloat(baseRate)
    this.dailyHours = parseFloat(dailyHours)
    this.bonuses = bonuses
  }

  isHoliday(dateStr) {
    return holidays.includes(format(parseISO(dateStr), 'yyyy-MM-dd'))
  }

  getEffectiveRate({ dateStr, shiftType = 'morning', sectorKey = 'health' }) {
    let rate = this.baseRate

    // Turno
    if (this.bonuses[shiftType]) {
      rate += this.baseRate * parseFloat(this.bonuses[shiftType])
    }

    // Fin de semana
    if (isWeekend(parseISO(dateStr))) {
      rate += this.baseRate * parseFloat(this.bonuses.weekend || 0)
    }

    // Festivo
    if (this.isHoliday(dateStr)) {
      rate += this.baseRate * parseFloat(this.bonuses.holiday || 0)
    }

    // Sector
    if (this.bonuses.sector && this.bonuses.sector[sectorKey]) {
      rate += this.baseRate * parseFloat(this.bonuses.sector[sectorKey])
    }

    return rate
  }

  compute(records) {
    let totalHours = 0
    let totalPay = 0

    for (const rec of records) {
      const start = parseISO(rec.start)
      const end = parseISO(rec.end)

      const minutes = differenceInMinutes(end, start)
      const hours = minutes / 60
      totalHours += hours

      const effectiveRate = this.getEffectiveRate({
        dateStr: rec.start,
        shiftType: rec.shiftType || 'morning',
        sectorKey: rec.sectorKey || 'health'
      })

      totalPay += hours * effectiveRate
    }

    return {
      totalHours,
      totalPay
    }
  }
}
