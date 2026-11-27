interface Props {
  emoji: string
  tone: string
  size?: number
  active?: boolean
  out?: boolean
}

/** Avatar bulat dengan cincin warna per karakter; bersinar saat gilirannya. */
export function Avatar({ emoji, tone, size = 52, active, out }: Props) {
  return (
    <span
      className={['avatar', active ? 'active' : '', out ? 'out' : ''].join(' ')}
      style={{ ['--tone' as string]: tone, width: size, height: size, fontSize: size * 0.55 }}
    >
      <span>{emoji}</span>
    </span>
  )
}

export const PERSONA_TONE: Record<string, string> = {
  haji: '#2a9d8f',
  dewi: '#ec5c9a',
  jago: '#3a86ff',
}
export const HUMAN_TONE = '#f4a261'
