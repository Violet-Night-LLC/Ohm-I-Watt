import { useEffect, useRef, useState } from 'react'

const CANVAS_HEIGHT = 320
const INK = '#e8e8e8'
const EXPORT_INK = '#141414'
const EXPORT_BG = '#ffffff'
const PEN_WIDTH = 2.4

function drawStrokes(context, strokes, width, height, color = INK) {
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.strokeStyle = color
  context.fillStyle = color
  context.lineWidth = PEN_WIDTH
  for (const stroke of strokes) {
    if (!stroke.length) continue
    context.beginPath()
    context.moveTo(stroke[0].x * width, stroke[0].y * height)
    if (stroke.length === 1) {
      context.arc(stroke[0].x * width, stroke[0].y * height, PEN_WIDTH / 2, 0, Math.PI * 2)
      context.fill()
      continue
    }
    for (let index = 1; index < stroke.length - 1; index += 1) {
      const point = stroke[index]
      const next = stroke[index + 1]
      context.quadraticCurveTo(point.x * width, point.y * height, (point.x + next.x) * width / 2, (point.y + next.y) * height / 2)
    }
    const last = stroke.at(-1)
    context.lineTo(last.x * width, last.y * height)
    context.stroke()
  }
}

export default function CircuitSketcher({ onConvert, busy, onStop }) {
  const canvasRef = useRef(null)
  const strokesRef = useRef([])
  const activeRef = useRef(null)
  const [strokeCount, setStrokeCount] = useState(0)

  function paint() {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    context.clearRect(0, 0, canvas.width, canvas.height)
    drawStrokes(context, strokesRef.current, canvas.width, canvas.height)
    if (activeRef.current) drawStrokes(context, [activeRef.current], canvas.width, canvas.height)
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const sync = () => {
      const rect = canvas.getBoundingClientRect()
      const ratio = window.devicePixelRatio || 1
      canvas.width = Math.max(1, Math.round(rect.width * ratio))
      canvas.height = Math.round(CANVAS_HEIGHT * ratio)
      canvas.getContext('2d').scale(ratio, ratio)
      // Strokes store normalized coordinates — redraw at the new size.
      const context = canvas.getContext('2d')
      context.clearRect(0, 0, rect.width, CANVAS_HEIGHT)
      drawStrokes(context, strokesRef.current, rect.width, CANVAS_HEIGHT)
    }
    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  function pointFromEvent(event) {
    const rect = canvasRef.current.getBoundingClientRect()
    return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / CANVAS_HEIGHT }
  }

  function onPointerDown(event) {
    if (busy) return
    canvasRef.current.setPointerCapture(event.pointerId)
    activeRef.current = [pointFromEvent(event)]
    paint()
  }
  function onPointerMove(event) {
    if (!activeRef.current) return
    activeRef.current.push(pointFromEvent(event))
    paint()
  }
  function onPointerUp() {
    if (!activeRef.current) return
    strokesRef.current.push(activeRef.current)
    activeRef.current = null
    setStrokeCount(strokesRef.current.length)
    paint()
  }

  function undo() {
    strokesRef.current.pop()
    setStrokeCount(strokesRef.current.length)
    paint()
  }
  function clear() {
    strokesRef.current = []
    activeRef.current = null
    setStrokeCount(0)
    paint()
  }

  function exportFile() {
    const scale = 2
    const rect = canvasRef.current.getBoundingClientRect()
    const exportCanvas = document.createElement('canvas')
    exportCanvas.width = Math.round(rect.width * scale)
    exportCanvas.height = CANVAS_HEIGHT * scale
    const context = exportCanvas.getContext('2d')
    context.fillStyle = EXPORT_BG
    context.fillRect(0, 0, exportCanvas.width, exportCanvas.height)
    context.scale(scale, scale)
    drawStrokes(context, strokesRef.current, rect.width, CANVAS_HEIGHT, EXPORT_INK)
    return new Promise((resolve) => exportCanvas.toBlob((blob) => resolve(new File([blob], 'circuit-sketch.png', { type: 'image/png' })), 'image/png'))
  }

  return (
    <div className="cb-sketch">
      <canvas
        ref={canvasRef}
        className="cb-sketch-canvas"
        style={{ height: CANVAS_HEIGHT }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        aria-label="Freehand circuit sketch — draw the loop, resistors, and battery"
      />
      <div className="cb-sketch-toolbar">
        <button className="button button-subtle" type="button" onClick={undo} disabled={!strokeCount || busy}>Undo</button>
        <button className="button button-subtle" type="button" onClick={clear} disabled={!strokeCount || busy}>Clear</button>
        {busy
          ? <button className="button button-subtle solver-stop" type="button" onClick={onStop}>Stop</button>
          : <button className="button button-primary" type="button" disabled={!strokeCount} onClick={async () => onConvert(await exportFile())}>Convert to circuit</button>}
        <span className="cb-sketch-hint">Draw the loop, zigzag resistors, and the battery — a vision model reads it into the builder.</span>
      </div>
    </div>
  )
}
