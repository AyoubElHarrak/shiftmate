// Los cálculos usan la hora local: fijamos la zona horaria para que los
// tests den el mismo resultado en cualquier máquina.
module.exports = async () => {
  process.env.TZ = 'Europe/Madrid'
}
