// price dari MySQL (DECIMAL) sering datang sebagai STRING "150000.00".
// Number() dulu, baru diformat. Hasil: "Rp 150.000"
export const rupiah = (n) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(n))
