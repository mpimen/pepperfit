let ctx: AudioContext | null = null

type NavigatorWithAudioSession = Navigator & { audioSession?: { type: string } }

/**
 * iOS solo deja sonar un AudioContext si se crea o se reanuda dentro de un gesto del usuario;
 * crearlo luego en un temporizador lo deja mudo. Llamar desde un tap (p. ej. al marcar una serie).
 */
export function unlockAudio() {
  try {
    // sonido corto que no depende del interruptor de silencio y no se queda pisando la música
    const nav = navigator as NavigatorWithAudioSession
    if (nav.audioSession) nav.audioSession.type = 'transient'
    ctx ??= new AudioContext()
    void ctx.resume()
    // reproducir un buffer vacío termina de desbloquearlo en Safari
    const src = ctx.createBufferSource()
    src.buffer = ctx.createBuffer(1, 1, 22050)
    src.connect(ctx.destination)
    src.start()
  } catch {
    /* sin audio */
  }
}

/** Tres pitidos y vibración (la vibración solo existe en Android). */
export function playAlert() {
  try {
    navigator.vibrate?.([200, 100, 200])
    ctx ??= new AudioContext()
    void ctx.resume()
    const t0 = ctx.currentTime
    for (let i = 0; i < 3; i++) {
      const t = t0 + i * 0.25
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.3, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.2)
    }
  } catch {
    /* sin audio */
  }
}
