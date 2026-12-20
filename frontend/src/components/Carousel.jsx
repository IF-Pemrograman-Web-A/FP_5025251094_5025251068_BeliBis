import { useEffect, useState } from 'react'

// Props:
//   slides   : [{ id, src?, alt? }]  -> kalau src kosong, tampil placeholder abu-abu
//   interval : jeda autoplay (ms)
export default function Carousel({ slides, interval = 4000 }) {
  // STATE = data yang kalau berubah, React menggambar ulang komponen.
  // Di versi HTML tadi ini variabel `index` + fungsi go() yang ubah DOM manual.
  const [index, setIndex] = useState(0)
  const total = slides.length

  // Modulo bikin loop: dari slide terakhir +1 balik ke 0, dari 0 -1 ke terakhir.
  const go = (i) => setIndex((i + total) % total)

  // AUTOPLAY. Efek ini jalan ulang tiap `index` berubah (lihat dependency array),
  // jadi timer otomatis di-reset setelah user klik panah/dot. Tidak perlu
  // clearInterval manual di handler. Fungsi return = cleanup: timer lama dibuang
  // sebelum yang baru dibuat, dan saat komponen hilang dari layar.
  useEffect(() => {
    const t = setInterval(() => setIndex((i) => (i + 1) % total), interval)
    return () => clearInterval(t)
  }, [index, total, interval])

  return (
    // overflow-hidden: slide di luar frame dipotong. relative: patokan tombol absolute.
    <section className="relative overflow-hidden bg-ph h-64 md:h-96" aria-label="Featured">
      {/* TRACK: semua slide berjajar horizontal, lalu seluruh track digeser.
          Geser 100% per slide karena tiap slide min-w-full (selebar frame).
          transition-transform bikin gesernya halus, bukan loncat. */}
      <div
        className="flex h-full transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {slides.map((s) => (
          <div key={s.id} className="min-w-full h-full">
            {s.src ? (
              // object-cover: gambar memenuhi frame, dipotong rapi tanpa gepeng
              <img src={s.src} alt={s.alt ?? ''} className="size-full object-cover" />
            ) : (
              <div className="size-full grid place-items-center">Slide {s.id}</div>
            )}
          </div>
        ))}
      </div>

      <button
        onClick={() => go(index - 1)}
        aria-label="Sebelumnya"
        className="absolute left-3 top-1/2 -translate-y-1/2 size-10 rounded-full bg-header/80 hover:bg-header grid place-items-center"
      >
        ◀
      </button>
      <button
        onClick={() => go(index + 1)}
        aria-label="Berikutnya"
        className="absolute right-3 top-1/2 -translate-y-1/2 size-10 rounded-full bg-header/80 hover:bg-header grid place-items-center"
      >
        ▶
      </button>

      {/* Dots: dibuat dari jumlah slide, jadi otomatis ikut kalau slide ditambah */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">
        {slides.map((s, i) => (
          <button
            key={s.id}
            onClick={() => go(i)}
            aria-label={`Slide ${i + 1}`}
            className={`size-3 rounded-full ${i === index ? 'bg-brand' : 'bg-main'}`}
          />
        ))}
      </div>
    </section>
  )
}
