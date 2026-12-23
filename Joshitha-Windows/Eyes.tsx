import { useEffect, useRef, useState } from 'react'
import photo from './eyes.webp'
import song from './song.m4a'
import { scene, type Status } from './scene'
import { useMusic } from './useMusic'
import './garden.css'

const icons = {
  replay: <path d="M3 10a9 9 0 1 1 1.9 7.6M3 4v6h6" />,
  pause: <path d="M8.5 5.5v13m7-13v13" strokeWidth="3.5" />,
  play: <path d="m7 5 11 7-11 7z" fill="currentColor" />,
  skip: <path d="m5.5 5 10 7-10 7zM19 5v14" />,
  in: (
    <>
      <circle cx="10.5" cy="10.5" r="7.25" />
      <path d="m16 16 5 5M7.5 10.5h6m-3-3v6" />
    </>
  ),
  out: (
    <>
      <circle cx="10.5" cy="10.5" r="7.25" />
      <path d="m16 16 5 5M7.5 10.5h6" />
    </>
  ),
  off: <path d="M12 4 6 9H3v6h3l6 5z M17 10l5 5m0-5-5 5" />,
  on: <path d="M11 4 5 9H2v6h3l6 5z M15 9a4.5 4.5 0 0 1 0 6M18 5a9 9 0 0 1 0 14" />,
}
function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="19"
      height="19"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  )
}

export default function Eyes() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const caption = useRef<HTMLParagraphElement>(null)
  const player = useRef<ReturnType<typeof scene> | null>(null)
  const { audioRef, soundOn, toggle, restart, unlock, available } = useMusic()
  const [status, setStatus] = useState<Status>({ mode: 'intro', paused: false, reduced: false })
  const [error, setError] = useState(false)
  const { mode, paused, reduced } = status
  const action = mode === 'intro' ? 'Skip intro' : mode === 'zoom' ? 'Zoom out' : 'Zoom in'
  const pauseLabel = paused ? 'Resume animation' : 'Pause animation'
  const musicLabel = soundOn ? 'Mute music' : 'Play music'

  function replay() {
    player.current?.replay()
    restart()
  }
  function activate(x?: number, y?: number) {
    player.current?.activate(x, y)
    unlock()
  }
  useEffect(() => {
    let active = true
    const img = new Image()
    img.src = photo
    Promise.all([img.decode(), document.fonts.load('200px "Great Vibes"').catch(() => [])])
      .then(() => {
        if (active) player.current = scene(canvas.current!, img, title.current!, caption.current!, setStatus)
      })
      .catch((err) => {
        console.error(err)
        if (active) setError(true)
      })
    function key(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
      switch (event.key.toLowerCase()) {
        case 'escape':
          player.current?.escape()
          break
        case 'r':
          replay()
          break
        case 'm':
          toggle()
          break
        case 'z':
          activate()
          break
        case ' ':
          if (event.target instanceof HTMLButtonElement) return
          event.preventDefault()
          player.current?.togglePause()
          break
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      active = false
      player.current?.dispose()
      player.current = null
      window.removeEventListener('keydown', key)
    }
  }, [toggle, unlock, restart])

  return (
    <main className="garden">
      <audio ref={audioRef} src={song} loop playsInline preload="auto" />
      <canvas
        ref={canvas}
        onClick={(e) => activate(e.clientX, e.clientY)}
        onPointerMove={(e) => player.current?.aim(e.clientX, e.clientY)}
        aria-label="Joshitha’s eyes drawn with her name. Tap either eye or press Z to zoom, Escape to return, R to replay, Space to pause and M for music."
      />
      <h1 ref={title}>
        <span aria-hidden="true" />
        <b>Joshitha</b>
        <span aria-hidden="true" />
      </h1>
      <p className="verse" ref={caption}>
        every letter is your name.
      </p>
      {error ? (
        <p role="alert">
          The portrait couldn’t load. <button onClick={() => location.reload()}>Retry</button>
        </p>
      ) : (
        <div role="group" aria-label="Portrait controls" className="controls">
          <button onClick={replay} aria-label="Replay" title="Replay (R)" aria-keyshortcuts="R">
            <Icon name="replay" />
          </button>
          {!reduced && (
            <button
              onClick={() => player.current?.togglePause()}
              aria-label={pauseLabel}
              title={pauseLabel + ' (Space)'}
              aria-keyshortcuts="Space"
            >
              <Icon name={paused ? 'play' : 'pause'} />
            </button>
          )}
          <button className="zoom" onClick={() => activate()} title={action + ' (Z)'} aria-keyshortcuts="Z">
            <Icon name={mode === 'intro' ? 'skip' : mode === 'zoom' ? 'out' : 'in'} />
            {action}
          </button>
          {available && (
            <button
              onClick={toggle}
              aria-label={musicLabel}
              title={musicLabel + ' (M)'}
              aria-keyshortcuts="M"
            >
              <Icon name={soundOn ? 'on' : 'off'} />
            </button>
          )}
        </div>
      )}
    </main>
  )
}
