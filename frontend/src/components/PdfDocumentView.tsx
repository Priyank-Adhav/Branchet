import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist'

export function PdfDocumentView({ src }: { src: string }) {
  const pagesRef = useRef<HTMLDivElement>(null)
  const zoomRef = useRef(1)
  const renderRef = useRef<(() => void) | null>(null)
  const [zoom, setZoom] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  function changeZoom(nextZoom: number) {
    const value = Math.max(0.5, Math.min(2.5, Math.round(nextZoom * 100) / 100))
    zoomRef.current = value
    setZoom(value)
    renderRef.current?.()
  }

  useEffect(() => {
    let disposed = false
    let generation = 0
    zoomRef.current = 1
    setZoom(1)
    setLoading(true)
    setError('')
    let documentTask: PDFDocumentLoadingTask | null = null
    let pdf: PDFDocumentProxy | null = null
    let resizeTimer = 0
    const renderTasks: RenderTask[] = []
    const container = pagesRef.current
    if (!container) return
    const resizeTarget = container.parentElement ?? container

    const renderPages = async () => {
      if (!pdf || disposed) return
      const currentGeneration = ++generation
      renderTasks.splice(0).forEach(task => task.cancel())
      container.replaceChildren()
      const availableWidth = Math.max(240, resizeTarget.clientWidth - 48)
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
      try {
        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
          if (disposed || currentGeneration !== generation) return
          const page = await pdf.getPage(pageNumber)
          const baseViewport = page.getViewport({ scale: 1 })
          const scale = availableWidth / baseViewport.width * zoomRef.current
          const viewport = page.getViewport({ scale })
          const canvas = document.createElement('canvas')
          const context = canvas.getContext('2d')
          if (!context) throw new Error('This browser could not draw the PDF preview.')
          canvas.width = Math.floor(viewport.width * pixelRatio)
          canvas.height = Math.floor(viewport.height * pixelRatio)
          canvas.style.width = `${viewport.width}px`
          canvas.style.height = `${viewport.height}px`
          canvas.setAttribute('aria-label', `PDF page ${pageNumber} of ${pdf.numPages}`)
          const frame = document.createElement('div')
          frame.className = 'pdf-page'
          frame.append(canvas)
          container.append(frame)
          const task = page.render({
            canvas,
            canvasContext: context,
            viewport,
            transform: pixelRatio === 1 ? undefined : [pixelRatio, 0, 0, pixelRatio, 0, 0],
          })
          renderTasks.push(task)
          await task.promise
        }
        if (!disposed && currentGeneration === generation) setLoading(false)
      } catch (reason) {
        if (!disposed && currentGeneration === generation) {
          setError(reason instanceof Error ? reason.message : 'Could not draw the PDF preview.')
          setLoading(false)
        }
      }
    }
    renderRef.current = () => { void renderPages() }

    let lastWidth = resizeTarget.clientWidth
    const observer = new ResizeObserver(() => {
      const nextWidth = resizeTarget.clientWidth
      if (nextWidth === lastWidth) return
      lastWidth = nextWidth
      window.clearTimeout(resizeTimer)
      resizeTimer = window.setTimeout(() => { void renderPages() }, 90)
    })
    observer.observe(resizeTarget)

    const load = async () => {
      try {
        const [pdfjs, worker] = await Promise.all([
          import('pdfjs-dist'),
          import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
        ])
        if (disposed) return
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default
        documentTask = pdfjs.getDocument({ url: src })
        pdf = await documentTask.promise
        if (disposed) return
        await renderPages()
      } catch (reason) {
        if (!disposed) {
          setError(reason instanceof Error ? reason.message : 'Could not open the PDF preview.')
          setLoading(false)
        }
      }
    }
    void load()

    return () => {
      disposed = true
      generation++
      observer.disconnect()
      window.clearTimeout(resizeTimer)
      renderTasks.splice(0).forEach(task => task.cancel())
      renderRef.current = null
      void documentTask?.destroy()
    }
  }, [src])

  return <div className="pdf-preview" aria-busy={loading}>
    {loading && <div className="pdf-render-status" role="status">Opening PDF preview…</div>}
    {error && <div className="pdf-render-error" role="alert"><strong>Could not show this PDF.</strong><span>{error}</span></div>}
    <div className="pdf-preview-toolbar" role="group" aria-label="PDF zoom controls">
      <button type="button" aria-label="Zoom out" title="Zoom out" disabled={zoom <= 0.5} onClick={() => changeZoom(zoom - 0.1)}>−</button>
      <span aria-live="polite">{Math.round(zoom * 100)}%</span>
      <button type="button" aria-label="Zoom in" title="Zoom in" disabled={zoom >= 2.5} onClick={() => changeZoom(zoom + 0.1)}>＋</button>
      <button type="button" className="pdf-fit-width" disabled={zoom === 1} onClick={() => changeZoom(1)}>Fit width</button>
    </div>
    <div className="pdf-pages" ref={pagesRef} aria-label="Compiled resume PDF" />
  </div>
}
