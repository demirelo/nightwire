import type { Metadata, Viewport } from 'next'
import './globals.css'
import './live.css'
import './end.css'
import './friend.css'

const title = 'Nightwire — Six choices. One minute.'
const description =
  'Leave a tape for a friend. Can they guess your six choices in 60 seconds? Or tune in live with a stranger.'
const image = 'https://nightwire-fm.demirelo.chatgpt.site/nightwire.png'

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0c0a1a' }
export const metadata: Metadata = {
  title: 'NIGHTWIRE — Pirate radio',
  description,
  openGraph: {
    title,
    description,
    images: [
      { url: image, width: 1200, height: 630, alt: 'A Nightwire cassette above the skyline at sunset.' },
    ],
  },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
  icons: { icon: '/favicon.svg' },
  robots: { index: false, follow: false },
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
