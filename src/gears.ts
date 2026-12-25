// Isometric gear train, ported from the legacy gearScene. World units are gear modules.
export function gearScene(canvas: HTMLCanvasElement, onPause: (v: boolean) => void) {
  const ctx = canvas.getContext('2d')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let yaw = -0.23,
    tilt = 0.68,
    zoom = 1,
    angle = 0,
    paused = reduced.matches,
    frame = 0,
    last = 0,
    visible = false
  let speed = 1,
    wire = false,
    split = 0,
    target = 0,
    ink = getComputedStyle(canvas).color
  const tau = 2 * Math.PI
  // One world unit per module. Adjacent pitch radii sum to the shaft distance.
  const gears = [
    [-30, 12],
    [-12, 24],
    [18, 36],
  ].map(([x, n]) => {
    const r = n / 2,
      outline = new Path2D(),
      marker = new Path2D()
    for (let i = 0; i < n; i++) {
      for (const [fraction, radius] of [
        [-0.5, r - 1.18],
        [-0.32, r - 1.18],
        [-0.14, r + 0.95],
        [0.14, r + 0.95],
        [0.32, r - 1.18],
      ]) {
        const a = ((i + fraction) * tau) / n
        outline.lineTo(radius * Math.cos(a), radius * Math.sin(a))
        if (!i) marker.lineTo(radius * Math.cos(a), radius * Math.sin(a))
      }
    }
    outline.closePath()
    marker.lineTo(r * 0.63, 0)
    marker.closePath()
    return { x, n, r, outline, marker }
  })
  function draw() {
    const w = canvas.width,
      h = canvas.height,
      s = (Math.min(w / 84, h / 51) * zoom) / (1 + split * 0.18)
    ctx.clearRect(0, 0, w, h)
    for (const { x: shaft, n, r, outline, marker } of gears) {
      const x = shaft + (n / 12 - 2) * split * 7
      ctx.save()
      ctx.translate(w / 2, h * 0.58)
      ctx.scale(s, s)
      ctx.lineWidth = 0.1
      ctx.strokeStyle = wire ? ink : '#ffffff66'
      const theta = ((angle * 12) / n) * (n === 24 ? -1 : 1) + (n === 24 ? Math.PI / n : 0)
      function plane(z: number) {
        ctx.translate(0, -z * Math.sin(tilt))
        ctx.scale(1, Math.cos(tilt))
        ctx.rotate(yaw)
        ctx.translate(x, 0)
      }
      function circle(radius: number, color: string | CanvasGradient) {
        ctx.beginPath()
        ctx.arc(0, 0, radius, 0, tau)
        ctx.fillStyle = color
        if (wire) ctx.stroke()
        else ctx.fill()
      }
      ctx.save()
      plane(-3)
      circle(r, '#10182a33')
      ctx.restore()
      ctx.save()
      plane(0)
      ctx.rotate(theta)
      ctx.fillStyle = n === 12 ? '#a82d18' : '#606571'
      if (wire) ctx.stroke(outline)
      else ctx.fill(outline)
      ctx.restore()
      // Extrude the tooth flanks with a directional light in camera space.
      const points: number[][] = []
      for (let i = 0; i < n; i++) {
        for (const [offset, rad] of [
          [-0.32, r - 1.18],
          [-0.14, r + 0.95],
          [0.14, r + 0.95],
          [0.32, r - 1.18],
        ]) {
          const a = yaw + theta + ((i + offset) * tau) / n
          points.push([
            x * Math.cos(yaw) + rad * Math.cos(a),
            (x * Math.sin(yaw) + rad * Math.sin(a)) * Math.cos(tilt),
          ])
        }
      }
      const depth = 3.5 * Math.sin(tilt)
      points.forEach(([a, b], i) => {
        const [c, d] = points[(i + 1) % points.length]
        if (c > a) return
        ctx.beginPath()
        ctx.moveTo(a, b)
        ctx.lineTo(c, d)
        ctx.lineTo(c, d - depth)
        ctx.lineTo(a, b - depth)
        ctx.closePath()
        const light = 48 - (20 * (d - b)) / Math.hypot(c - a, d - b)
        ctx.fillStyle = n === 12 ? 'hsl(9 72% ' + light * 0.8 + '%)' : 'hsl(215 9% ' + light + '%)'
        if (wire) ctx.stroke()
        else ctx.fill()
      })
      plane(3.5)
      const g = ctx.createLinearGradient(-r, -r, r, r)
      g.addColorStop(0, n === 12 ? '#ff8660' : '#fffefa')
      g.addColorStop(1, n === 12 ? '#cc3018' : '#b5bbc3')
      ctx.rotate(theta)
      ctx.fillStyle = g
      if (wire) ctx.stroke(outline)
      else ctx.fill(outline)
      ctx.strokeStyle = wire ? ink : '#ffffffaa'
      ctx.lineWidth = 0.13
      ctx.stroke(outline)
      circle(r * 0.76, '#151e3030')
      circle(r * 0.71, g)
      for (let i = 0; i < n / 4; i++) {
        ctx.rotate(tau / (n / 4))
        ctx.save()
        ctx.translate(r * 0.52, 0)
        circle(r * 0.095, '#414958')
        ctx.restore()
      }
      circle(r * 0.32, '#faf8ee')
      circle(r * 0.26, '#414653')
      circle(r * 0.15, g)
      ctx.fillStyle = n === 12 ? '#fff4db' : '#ee4724'
      if (!wire) ctx.fill(marker)
      ctx.restore()
    }
  }
  function tick(now: number) {
    const dt = Math.min(60, now - last)
    if (!paused) angle += dt * speed * 0.00085
    split = reduced.matches ? target : split + (target - split) * (1 - Math.exp(-dt / 90))
    last = now
    draw()
    if (!paused || Math.abs(target - split) > 0.001) frame = requestAnimationFrame(tick)
  }
  function refresh() {
    cancelAnimationFrame(frame)
    if (!visible || document.hidden) return
    last = performance.now()
    tick(last)
  }
  function pause(v: boolean) {
    paused = v
    onPause(v)
    refresh()
  }
  function orbit(dx: number, dy: number) {
    yaw = Math.min(0.62, Math.max(-0.62, yaw + dx))
    tilt = Math.min(1.24, Math.max(0.05, tilt + dy))
    refresh()
  }
  function reset() {
    angle = 0
    yaw = -0.23
    tilt = 0.68
    zoom = 1
    pause(reduced.matches)
  }
  function keyboard(e: KeyboardEvent) {
    switch (e.key) {
      case 'ArrowLeft':
        orbit(-0.08, 0)
        break
      case 'ArrowRight':
        orbit(0.08, 0)
        break
      case 'ArrowUp':
        orbit(0, -0.08)
        break
      case 'ArrowDown':
        orbit(0, 0.08)
        break
      case ' ':
        pause(!paused)
        break
      case 'Home':
        reset()
        break
      case '+':
      case '=':
        zoom = Math.min(zoom * 1.15, 2.4)
        refresh()
        break
      case '-':
        zoom = Math.max(zoom / 1.15, 0.6)
        refresh()
        break
      default:
        return
    }
    e.preventDefault()
  }
  const size = new ResizeObserver(() => {
    const scale = Math.min(devicePixelRatio, 2)
    canvas.width = canvas.clientWidth * scale
    canvas.height = canvas.clientHeight * scale
    refresh()
  })
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    refresh()
  })
  const respect = () => {
    if (reduced.matches) pause(true)
  }
  size.observe(canvas)
  observer.observe(canvas)
  canvas.addEventListener('keydown', keyboard)
  reduced.addEventListener('change', respect)
  document.addEventListener('visibilitychange', refresh)
  return {
    pause,
    orbit,
    reset,
    update(rate: number, explode: boolean, lines: boolean) {
      speed = rate
      target = Number(explode)
      wire = lines
      ink = getComputedStyle(canvas).color
      refresh()
    },
    dispose() {
      cancelAnimationFrame(frame)
      size.disconnect()
      observer.disconnect()
      canvas.removeEventListener('keydown', keyboard)
      reduced.removeEventListener('change', respect)
      document.removeEventListener('visibilitychange', refresh)
    },
  }
}
