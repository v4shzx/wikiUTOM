'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Accessibility, Type, Contrast, Eye, BookOpen,
  Underline, Sliders, RotateCcw, X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'

interface A11ySettings {
  textSize: '100' | '115' | '125'
  highContrast: boolean
  grayscale: boolean
  readableFont: boolean
  underlineLinks: boolean
  reduceMotion: boolean
}

const DEFAULT_SETTINGS: A11ySettings = {
  textSize: '100',
  highContrast: false,
  grayscale: false,
  readableFont: false,
  underlineLinks: false,
  reduceMotion: false,
}

const STORAGE_KEY = 'wiki-utom-a11y'

export default function AccessibilityWidget() {
  const [isOpen, setIsOpen] = useState(false)
  const [settings, setSettings] = useState<A11ySettings>(DEFAULT_SETTINGS)
  const [isLoaded, setIsLoaded] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Cargar configuración guardada al montar
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        setSettings({ ...DEFAULT_SETTINGS, ...parsed })
      }
    } catch {
      // Ignorar error de almacenamiento
    }
    setIsLoaded(true)
  }, [])

  // Aplicar clases y atributos al documento HTML
  useEffect(() => {
    if (!isLoaded) return

    const root = document.documentElement

    // Tamaño de texto
    if (settings.textSize === '100') {
      root.removeAttribute('data-text-size')
    } else {
      root.setAttribute('data-text-size', settings.textSize)
    }

    // Clases auxiliares
    root.classList.toggle('high-contrast', settings.highContrast)
    root.classList.toggle('grayscale-mode', settings.grayscale)
    root.classList.toggle('readable-font', settings.readableFont)
    root.classList.toggle('underline-links', settings.underlineLinks)
    root.classList.toggle('reduce-motion', settings.reduceMotion)

    // Guardar en localStorage
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    } catch {
      // Ignorar error de almacenamiento
    }

    // Notificar a componentes dependientes (p.ej. plexus effect)
    window.dispatchEvent(new CustomEvent('a11y-change', { detail: settings }))
  }, [settings, isLoaded])

  // Cerrar al hacer clic fuera o presionar Escape
  useEffect(() => {
    if (!isOpen) return

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const hasActiveModifiers =
    settings.textSize !== '100' ||
    settings.highContrast ||
    settings.grayscale ||
    settings.readableFont ||
    settings.underlineLinks ||
    settings.reduceMotion

  const handleReset = () => {
    setSettings(DEFAULT_SETTINGS)
  }

  return (
    <div
      ref={containerRef}
      className="fixed bottom-20 left-4 z-50 select-none sm:bottom-16 sm:left-6"
    >
      {/* Panel flotante de opciones de accesibilidad */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Panel de opciones de accesibilidad"
          aria-modal="true"
          className="absolute bottom-16 left-0 mb-1 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-2xl ring-1 ring-black/10 animate-in fade-in-0 zoom-in-95 duration-200"
        >
          {/* Cabecera del panel */}
          <div className="flex items-start justify-between gap-2 pb-2">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-blue-600/10 text-blue-600">
                <Accessibility className="size-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold tracking-tight">Accesibilidad</h2>
                <p className="text-[11px] text-muted-foreground">Opciones de visualización y lectura</p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => setIsOpen(false)}
              className="size-7 rounded-full text-muted-foreground hover:text-foreground"
              aria-label="Cerrar panel de accesibilidad"
            >
              <X className="size-4" />
            </Button>
          </div>

          <Separator className="my-2" />

          {/* Opciones */}
          <div className="space-y-3 py-1 text-xs">
            {/* Tamaño del texto */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-muted-foreground">
                <span className="flex items-center gap-1.5 font-medium text-foreground">
                  <Type className="size-3.5" />
                  Tamaño del texto
                </span>
                <span className="text-[11px] font-semibold text-blue-600">
                  {settings.textSize === '100' ? 'Normal' : settings.textSize === '115' ? '+15%' : '+25%'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, textSize: '100' }))}
                  className={`flex h-8 items-center justify-center rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    settings.textSize === '100'
                      ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                      : 'border-border bg-muted/40 hover:bg-muted text-foreground'
                  }`}
                >
                  Normal
                </button>
                <button
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, textSize: '115' }))}
                  className={`flex h-8 items-center justify-center rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    settings.textSize === '115'
                      ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                      : 'border-border bg-muted/40 hover:bg-muted text-foreground'
                  }`}
                >
                  Grande
                </button>
                <button
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, textSize: '125' }))}
                  className={`flex h-8 items-center justify-center rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    settings.textSize === '125'
                      ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                      : 'border-border bg-muted/40 hover:bg-muted text-foreground'
                  }`}
                >
                  Extra
                </button>
              </div>
            </div>

            <Separator />

            {/* Alto contraste */}
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="a11y-contrast" className="flex items-center gap-1.5 cursor-pointer">
                <Contrast className="size-3.5 text-muted-foreground" />
                <span>Alto contraste</span>
              </label>
              <Switch
                id="a11y-contrast"
                checked={settings.highContrast}
                onCheckedChange={(checked) => setSettings((s) => ({ ...s, highContrast: checked }))}
                className="data-checked:bg-blue-600"
                aria-label="Alternar alto contraste"
              />
            </div>

            {/* Escala de grises */}
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="a11y-grayscale" className="flex items-center gap-1.5 cursor-pointer">
                <Eye className="size-3.5 text-muted-foreground" />
                <span>Escala de grises (monocromo)</span>
              </label>
              <Switch
                id="a11y-grayscale"
                checked={settings.grayscale}
                onCheckedChange={(checked) => setSettings((s) => ({ ...s, grayscale: checked }))}
                className="data-checked:bg-blue-600"
                aria-label="Alternar escala de grises"
              />
            </div>

            {/* Texto legible */}
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="a11y-readable" className="flex items-center gap-1.5 cursor-pointer">
                <BookOpen className="size-3.5 text-muted-foreground" />
                <span>Espaciado de lectura</span>
              </label>
              <Switch
                id="a11y-readable"
                checked={settings.readableFont}
                onCheckedChange={(checked) => setSettings((s) => ({ ...s, readableFont: checked }))}
                className="data-checked:bg-blue-600"
                aria-label="Alternar texto y espaciado legible"
              />
            </div>

            {/* Subrayar enlaces */}
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="a11y-underline" className="flex items-center gap-1.5 cursor-pointer">
                <Underline className="size-3.5 text-muted-foreground" />
                <span>Subrayar enlaces</span>
              </label>
              <Switch
                id="a11y-underline"
                checked={settings.underlineLinks}
                onCheckedChange={(checked) => setSettings((s) => ({ ...s, underlineLinks: checked }))}
                className="data-checked:bg-blue-600"
                aria-label="Alternar subrayado de enlaces"
              />
            </div>

            {/* Reducir animaciones */}
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="a11y-motion" className="flex items-center gap-1.5 cursor-pointer">
                <Sliders className="size-3.5 text-muted-foreground" />
                <span>Pausar animaciones</span>
              </label>
              <Switch
                id="a11y-motion"
                checked={settings.reduceMotion}
                onCheckedChange={(checked) => setSettings((s) => ({ ...s, reduceMotion: checked }))}
                className="data-checked:bg-blue-600"
                aria-label="Alternar reducción de movimiento"
              />
            </div>
          </div>

          <Separator className="my-2.5" />

          {/* Pie del panel con botón restablecer */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[11px] text-muted-foreground">
              {hasActiveModifiers ? 'Ajustes activos' : 'Valores por defecto'}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={handleReset}
              disabled={!hasActiveModifiers}
              className="h-7 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="size-3" />
              Restablecer
            </Button>
          </div>
        </div>
      )}

      {/* Botón flotante anclado en la esquina inferior izquierda */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Abrir panel de accesibilidad"
        aria-expanded={isOpen}
        className="group relative flex size-14 items-center justify-center rounded-full bg-[#123B66] text-white shadow-xl ring-2 ring-white/80 transition-all duration-200 hover:scale-105 hover:bg-[#0f2f52] active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#123B66]/40 cursor-pointer"
      >
        <Accessibility className="size-6 transition-transform duration-200 group-hover:scale-110" />

        {/* Indicador de ajustes activos */}
        {hasActiveModifiers && (
          <span
            className="absolute top-0 right-0 size-3 rounded-full bg-emerald-400 ring-2 ring-white"
            title="Ajustes de accesibilidad activos"
          />
        )}
      </button>
    </div>
  )
}
