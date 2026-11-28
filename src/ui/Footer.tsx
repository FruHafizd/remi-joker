const AUTHOR = { name: 'Hafiz', url: 'https://github.com/FruHafizd' }

/** Kredit pembuat di layar awal dan lobi. */
export function Footer() {
  return (
    <footer className="credit">
      Dibuat dengan ♥ oleh{' '}
      <a href={AUTHOR.url} target="_blank" rel="noopener noreferrer">
        {AUTHOR.name}
      </a>
      <span aria-hidden="true"> · </span>
      <a href={AUTHOR.url} target="_blank" rel="noopener noreferrer">
        GitHub
      </a>
    </footer>
  )
}
