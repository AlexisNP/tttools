const picture = (width: number, height: number, drawing: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${drawing}</svg>`
  )}`

const captain = `
  <rect width="280" height="350" fill="#c9d6d0"/>
  <path d="M0 238c40-22 70 8 118-10s96-30 162 4v118H0Z" fill="#8fada6"/>
  <path d="M92 176C88 120 112 92 140 92s52 28 48 84c-6 26-14 40-18 60h-60c-4-20-12-34-18-60Z" fill="#5b2f22"/>
  <path d="M118 208h44v52h-44Z" fill="#c58f6c"/>
  <path d="M20 350c4-58 40-84 98-96 6 14 38 14 44 0 58 12 94 38 98 96Z" fill="#2f4a52"/>
  <path d="m118 254 22 38 22-38 12 4-34 60-34-60Z" fill="#d9b26a"/>
  <ellipse cx="140" cy="170" rx="42" ry="52" fill="#c58f6c"/>
  <path d="M58 132c30-6 40-58 82-58s52 52 82 58c-24 14-52 18-82 18s-58-4-82-18Z" fill="#d9b26a"/>
  <path d="M100 152c10-8 70-8 80 0-4-20-18-30-40-30s-36 10-40 30Z" fill="#5b2f22"/>`

const reeve = `
  <rect width="280" height="350" fill="#3a444b"/>
  <path d="M0 238c40-22 70 8 118-10s96-30 162 4v118H0Z" fill="#2a3238"/>
  <path d="M66 286c-4-70 4-126 26-160 14-22 30-34 48-34s34 12 48 34c22 34 30 90 26 160Z" fill="#5f5874"/>
  <path d="M118 208h44v52h-44Z" fill="#d6b79c"/>
  <path d="M20 350c4-58 40-84 98-96 6 14 38 14 44 0 58 12 94 38 98 96Z" fill="#5f5874"/>
  <ellipse cx="140" cy="170" rx="42" ry="52" fill="#d6b79c"/>
  <path d="M98 172c-2-38 16-60 42-60s44 22 42 60c-6-24-20-36-42-36s-36 12-42 36Z" fill="#8d84a6"/>`

export const kitPortraits = {
  captain: picture(280, 350, captain),
  reeve: picture(280, 350, reeve),
  wide: picture(
    700,
    350,
    `<rect width="700" height="350" fill="#c9d6d0"/><g transform="translate(210)">${captain}</g>`
  ),
  missing: "data:image/webp,missing"
}
