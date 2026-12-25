import { useEffect, useState } from 'react'

// Props:
//   slides   : [{ id, src?, alt? }]  -> kalau src kosong, tampil placeholder abu-abu
//   interval : jeda autoplay (ms)
export default function Carousel({ slides, interval = 4000 }) {
  const [index, setIndex] = useState(0)
  const total = slides.length

  // Modulo bikin loop: dari slide terakhir +1 balik ke 0, dari 0 -1 ke terakhir.
  const go = (i) => setIndex((i + total) % total)

  // Autoplay. Efek jalan ulang tiap `index` berubah, jadi timer otomatis ter-reset
  // setelah user klik, dan tidak langsung loncat sedetik setelah klik.
  useEffect(() => {
    const t = setInterval(() => setIndex((i) => (i + 1) % total), interval)
    return () => clearInterval(t)
  }, [index, total, interval])

  return (
    <section
      className="relative overflow-hidden bg-ph h-48 sm:h-64 md:h-96"
      aria-label="Featured"
    >
      {/* TRACK: slide berjajar horizontal, track-nya digeser */}
      <div
        className="flex h-full transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {slides.map((s) => (
          <div key={s.id} className="min-w-full h-full">
            {s.src ? (
              <img src={s.src} alt={s.alt ?? ''} className="size-full object-cover" />
            ) : (
              <div className="size-full grid place-items-center">Slide {s.id}</div>
            )}
          </div>
        ))}
      </div>

      {/* ZONA KLIK: dua <button> transparan, masing-masing menutupi separuh carousel.
          Kiri = mundur, kanan = maju. Pakai <button> (bukan div onClick) supaya bisa
          difokus dengan Tab dan ditekan dengan Enter/Space, jadi aksesibel.
          cursor-w-resize / cursor-e-resize = kursor berbentuk panah ke arah geser,
          sebagai petunjuk visual pengganti tombol panah. */}
      <button
        onClick={() => go(index - 1)}
        aria-label="Slide sebelumnya"
        className="absolute inset-y-0 left-0 w-1/2 cursor-w-resize"
      />
      <button
        onClick={() => go(index + 1)}
        aria-label="Slide berikutnya"
        className="absolute inset-y-0 right-0 w-1/2 cursor-e-resize"
      />

      {/* Dots = indikator posisi. pointer-events-none supaya klik di area dots
          tetap diteruskan ke zona kiri/kanan di bawahnya, bukan "tertahan" dots. */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">
        {slides.map((s, i) => (
          <span
            key={s.id}
            className={`size-2.5 md:size-3 rounded-full ${i === index ? 'bg-brand' : 'bg-main'}`}
          />
        ))}
      </div>
    </section>
  )
}
