import { useId } from 'react'

const inks = [
  ['#ff994d', '#fb5265', '#815ce7', '#55d8c2'],
  ['#ffc360', '#fb8455', '#e95169', '#9948a2'],
  ['#7ae6bf', '#37b8c4', '#4761bf', '#fa7053'],
  ['#fdaf97', '#ff638d', '#a15ce6', '#6a439d'],
  ['#b2a1ff', '#7864f5', '#1e9ac5', '#59ded9'],
]

type CassetteProps = { theme: number; running?: boolean; label?: string }

export function Cassette({ theme, running = false, label = 'SIDE A' }: CassetteProps) {
  const prefix = 'tape-' + useId().replace(/[^a-z0-9_-]/gi, '')
  const url = (id: string) => 'url(#' + prefix + '-' + id + ')'
  const stripe = inks[theme] ?? inks[0]

  function spool(x: number) {
    return (
      <g key={x} transform={`translate(${x} 77)`}>
        <circle r="25" fill="#0b0a14" stroke="#5f5d6a" strokeWidth=".9" />
        <circle r="22" fill={url('steel')} />
        <circle r="19" fill="#10101d" stroke="#252435" />
        <g transform={x < 150 ? 'rotate(7)' : 'rotate(-21)'}>
          <g className={running ? 'nw-tape-hub' : undefined}>
            <circle r="17" fill="#fff1d8" />
            <circle r="12" fill="#080915" />
            {Array.from({ length: 6 }, (_, i) => (
              <g key={i} transform={`rotate(${i * 60})`}>
                <rect x="-2.2" y="-13" width="4.4" height="5" rx=".65" fill="#fff1d8" />
                <path d="M-2 -13.6h4" stroke="#9a827b" strokeWidth="1.6" transform="rotate(30)" />
              </g>
            ))}
          </g>
        </g>
        <path d="M-17 0a17 17 0 0 1 34 0" fill="none" stroke="#794844" strokeOpacity=".38" strokeWidth="2" />
      </g>
    )
  }

  return (
    <svg
      className="cassette"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 300 174"
      width="100%"
      style={{ display: 'block', width: '100%', height: 'auto' }}
      aria-hidden="true"
    >
      <style>{`
        @keyframes nw-tape-spin { to { transform: rotate(360deg) } }
        @media (prefers-reduced-motion:no-preference) {
          .nw-tape-hub { transform-origin:0 0; transform-box:view-box; animation:nw-tape-spin 3s linear infinite }
        }
      `}</style>
      <defs>
        <linearGradient id={prefix + '-case'} x2="0" y2="1">
          <stop stopColor="#504d5d" />
          <stop offset=".09" stopColor="#2b2c3e" />
          <stop offset=".74" stopColor="#171825" />
          <stop offset="1" stopColor="#32303f" />
        </linearGradient>
        <linearGradient id={prefix + '-steel'} x2=".36" y2="1">
          <stop stopColor="#b8b5c8" />
          <stop offset=".55" stopColor="#686777" />
          <stop offset="1" stopColor="#373441" />
        </linearGradient>
        <linearGradient id={prefix + '-paper'} x2="1" y2=".42">
          <stop stopColor="#ffe4c4" />
          <stop offset=".58" stopColor="#fff1d9" />
          <stop offset="1" stopColor="#ffc6a3" />
        </linearGradient>
        <linearGradient id={prefix + '-glass'} x2=".42" y2="1">
          <stop stopColor="#201e34" />
          <stop offset=".48" stopColor="#53536c" />
          <stop offset="1" stopColor="#242039" />
        </linearGradient>
        <clipPath id={prefix + '-print'}>
          <rect x="15" y="14" width="270" height="111" rx="6" />
        </clipPath>
        <clipPath id={prefix + '-window'}>
          <rect x="120" y="63" width="60" height="28" rx="5" />
        </clipPath>
      </defs>

      <rect x="1" y="1" width="298" height="172" rx="12" fill="#060611" stroke="#080812" strokeWidth="2" />
      <rect
        x="2"
        y="2"
        width="296"
        height="167"
        rx="10"
        fill={url('case')}
        stroke="#737182"
        strokeWidth="1.3"
      />
      <path
        d="M4 13Q4 4 13 4H287Q296 4 296 13"
        stroke="#b4b3bf"
        strokeOpacity=".34"
        strokeWidth="1.5"
        fill="none"
      />
      <rect x="12" y="11" width="276" height="117" rx="8" fill="#0a0b15" stroke="#716a7b" strokeWidth=".6" />
      <g clipPath={url('print')}>
        <rect x="15" y="14" width="270" height="111" fill={url('paper')} />
        <path fill="#1c1b2a" d="M15 44h270v65H15z" />
        {stripe.map((ink, i) => (
          <path
            key={i}
            transform={`translate(${i * 24} 0)`}
            fill={ink}
            d="M-53 118 7 44h23l-60 74ZM43 118l60-74h23l-60 74ZM139 118l60-74h23l-60 74ZM235 118l60-74h23l-60 74Z"
          />
        ))}
        <path fill={stripe[0]} d="M15 102h270v23H15Z" />
        <path fill={stripe[1]} d="M15 110h270v15H15Z" />
        <path fill={stripe[2]} d="M15 118h270v7H15Z" />
        <path d="M15 102h270" stroke="#181623" strokeWidth="1" />
      </g>
      <g
        transform="translate(27 37) skewX(-12)"
        fontFamily="Archivo,Arial Black,sans-serif"
        fontSize="22"
        letterSpacing="-1.3"
      >
        <text y="1.7" fill={stripe[1]}>
          NIGHTWIRE
        </text>
        <text fill="#151323">NIGHTWIRE</text>
      </g>
      <path d="M183 37h89" stroke="#2c2631" strokeWidth="1.2" />
      <text
        x="227"
        y="34"
        textAnchor="middle"
        fontFamily="Mono,monospace"
        fontWeight="700"
        fontSize="14"
        letterSpacing="1"
        fill="#201a26"
      >
        {label}
      </text>

      <rect x="54" y="45" width="192" height="65" rx="32.5" fill="#13131f" stroke="#0b0b18" strokeWidth="2" />
      <rect x="57" y="47" width="186" height="60" rx="30" fill={url('case')} stroke="#5c5b6b" />
      <rect x="61" y="51" width="178" height="52" rx="26" fill="#10101d" />
      {spool(87)}
      {spool(213)}
      <rect x="118" y="61" width="64" height="32" rx="6.5" fill="#080915" stroke="#4a4858" />
      <g clipPath={url('window')}>
        <rect x="120" y="63" width="60" height="28" fill={url('glass')} />
        <circle cx="87" cy="77" r="50" fill="#311e29" stroke="#ad6963" strokeWidth="1.5" />
        <circle cx="213" cy="77" r="44" fill="#311e29" stroke="#ad6963" strokeWidth="1.5" />
        <path d="M112 91l24-28h16l-24 28zm22 0 24-28h6l-24 28z" fill="#fff4ed" opacity=".11" />
      </g>
      {Array.from({ length: 11 }, (_, i) => (
        <path key={i} stroke="#c5bcc0" d={`M${125 + i * 5} 63v${i % 5 === 0 ? 6 : 3}`} />
      ))}

      <path
        d="M52 168l10-29q1.5-6 8-6h160q6.5 0 8 6l10 29Z"
        fill={url('case')}
        stroke="#0b0b15"
        strokeWidth="2"
      />
      <path d="M55 165l9-26q1-4 6-4h160q5 0 6 4l9 26" stroke="#716c80" fill="none" />
      {[80, 112, 188, 220].map((x, i) => (
        <circle
          key={x}
          cx={x}
          cy={i === 1 || i === 2 ? 149 : 156}
          r={i === 1 || i === 2 ? 5 : 7}
          fill="#080811"
          stroke="#555469"
          strokeWidth="1.4"
        />
      ))}
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(300 0) scale(-1 1)' : undefined}>
          <path d="M6 70h3v35H6z" fill="#070812" />
          {Array.from({ length: 7 }, (_, j) => (
            <path key={j} stroke="#11101c" strokeWidth="2" d={`M${23 + j * 4} 136v22`} />
          ))}
        </g>
      ))}
      {[
        [9, 9],
        [291, 9],
        [9, 161],
        [291, 161],
        [150, 143],
      ].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${19 + i * 59})`}>
          <circle r="3.8" fill={url('steel')} stroke="#090814" />
          <path d="M-2.1 0h4.2M0-2.1v4.2" fill="none" stroke="#080812" strokeWidth="1.35" />
        </g>
      ))}
      <path
        d="M143 159l7-5 7 5"
        fill="none"
        stroke={running ? stripe[0] : '#827d95'}
        strokeWidth="2"
        style={running ? { filter: `drop-shadow(0 0 3px ${stripe[0]})` } : undefined}
      />
    </svg>
  )
}
