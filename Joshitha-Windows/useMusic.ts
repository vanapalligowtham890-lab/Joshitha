import { useCallback, useEffect, useRef, useState } from 'react'

export function useMusic() {
  const audioRef = useRef<HTMLAudioElement>(null)
  const muted = useRef(false)
  const generation = useRef(0)
  const fade = useRef<number | undefined>(undefined)
  const [soundOn, setSoundOn] = useState(false)
  const [available, setAvailable] = useState(true)

  const cancel = useCallback(() => {
    generation.current++
    window.clearInterval(fade.current)
    fade.current = undefined
  }, [])

  const startFade = useCallback(
    (audio: HTMLAudioElement) => {
      window.clearInterval(fade.current)
      setSoundOn(true)
      const start = performance.now()
      fade.current = window.setInterval(() => {
        const progress = Math.min(1, (performance.now() - start) / 4800)
        // Smooth perceptual swell from near-silence out to 0.82 over 4.8 seconds.
        audio.volume = Math.max(0.00001, 0.82 * progress ** 2.2)
        if (progress === 1) {
          window.clearInterval(fade.current)
          fade.current = undefined
        }
      }, 30)
    },
    []
  )

  const play = useCallback(
    async (rewind: boolean) => {
      const audio = audioRef.current
      if (!audio || audio.error) return
      if (!rewind && !audio.paused) {
        // Guard against native autoPlay starting before useEffect while volume is still near zero.
        if (fade.current === undefined && audio.volume < 0.05 && !muted.current) {
          startFade(audio)
        }
        return
      }
      if (rewind) audio.currentTime = 0
      if (muted.current) return
      cancel()
      const request = generation.current
      // Almost-silent start ensures the browser counts this as audible playback
      // rather than pausing as soon as the fade-in lifts volume above zero.
      audio.volume = 0.00001
      try {
        await audio.play()
      } catch (error) {
        if (request !== generation.current) return
        setSoundOn(false)
        if (error instanceof DOMException && error.name === 'NotSupportedError') {
          setAvailable(false)
        }
        return
      }
      if (request !== generation.current || audio.paused) return
      startFade(audio)
    },
    [cancel, startFade]
  )

  const toggle = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      muted.current = false
      void play(false)
    } else {
      muted.current = true
      cancel()
      audio.pause()
      setSoundOn(false)
    }
  }, [cancel, play])

  const unlock = useCallback(() => {
    void play(false)
  }, [play])

  const restart = useCallback(() => {
    void play(true)
  }, [play])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.loop = true
    function paused() {
      if (!audio?.paused) return
      cancel()
      setSoundOn(false)
    }
    function failed() {
      cancel()
      setSoundOn(false)
      setAvailable(false)
    }
    audio.addEventListener('pause', paused)
    audio.addEventListener('error', failed)
    if (audio.error) failed()
    else unlock()
    return () => {
      audio.removeEventListener('pause', paused)
      audio.removeEventListener('error', failed)
      cancel()
      audio.pause()
    }
  }, [cancel, unlock])

  return { audioRef, soundOn, toggle, restart, unlock, available }
}
