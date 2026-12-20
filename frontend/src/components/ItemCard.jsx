// Satu card = satu komponen, dipakai berulang lewat .map() di Home.
// Semua yang berubah-ubah (foto, judul, deskripsi) masuk lewat props.
export default function ItemCard({ image, title, description }) {
  return (
    <article className="bg-soft p-4 flex flex-col gap-3">
      {/* aspect-square: selalu kotak berapa pun lebar kolom grid-nya */}
      <div className="aspect-square bg-ph">
        {image && <img src={image} alt={title} className="size-full object-cover" />}
      </div>
      <h3 className="text-xl font-medium">{title}</h3>
      <p className="text-sm leading-snug">{description}</p>
    </article>
  )
}
