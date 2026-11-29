'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import PlexusEffect from '@/components/plexus-effect'
import {
  Mail, Lock, Eye, EyeOff, ArrowRight, ShieldCheck,
  AlertCircle, HelpCircle, Loader2, CheckCircle2
} from 'lucide-react'
import { createClient, toAuthEmail } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'

export interface UserProfile {
  id: string
  studentId: string
  name: string
  fullName: string
  initials: string
  career: string
  email: string
  role: string
  bio: string
  isAdmin: boolean
  mustChangePassword: boolean
  notifReplies: boolean
  notifNotices: boolean
  notifDigest: boolean
}

interface LoginViewProps {
  // La sesión la detecta app/page.tsx con onAuthStateChange; aquí solo se avisa la preferencia
  onLogin: (remember: boolean) => void
}

// Textos de referencia: sustituir por los documentos oficiales de la universidad
const infoContent = {
  rules: {
    title: 'Guía de convivencia',
    items: [
      'Trata con respeto a compañeros, docentes y personal administrativo.',
      'Publica en la categoría correcta y busca antes de abrir un hilo repetido.',
      'No compartas datos personales, exámenes ni material con derechos de autor sin permiso.',
      'Evita spam, publicidad o contenido ajeno a la vida universitaria.',
      'Reporta cualquier contenido inapropiado al equipo de moderación.',
    ],
  },
  privacy: {
    title: 'Privacidad',
    items: [
      'Tu nombre, carrera y publicaciones son visibles para la comunidad UTOM.',
      'Tu correo institucional solo se usa para autenticarte y enviarte avisos.',
      'Con "Recordarme" tu sesión se guarda únicamente en este navegador.',
      'Puedes cerrar sesión en cualquier momento para borrar esos datos del equipo.',
    ],
  },
}

export default function LoginView({ onLogin }: LoginViewProps) {
  const router = useRouter()
  const [isModerator, setIsModerator] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  // Restaurar un mensaje de error pendiente tras un cierre de sesión (p. ej. sin permisos de moderador)
  useEffect(() => {
    try {
      const pending = sessionStorage.getItem('login-error')
      if (pending) {
        setErrorMessage(pending)
        sessionStorage.removeItem('login-error')
      }
    } catch {
      // Ignorar
    }
  }, [])

  // Modal recuperación de contraseña
  const [forgotModal, setForgotModal] = useState(false)

  // Se conserva el último documento abierto para que el diálogo no cambie durante su animación de cierre
  const [infoModal, setInfoModal] = useState<keyof typeof infoContent>('rules')
  const [infoOpen, setInfoOpen] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage('')

    if (!email.trim()) {
      setErrorMessage('Por favor ingresa tu correo institucional o matrícula.')
      return
    }

    if (!password.trim()) {
      setErrorMessage('Por favor ingresa tu contraseña.')
      return
    }

    setIsLoading(true)

    const supabase = createClient()
    const { data, error } = await supabase.auth.signInWithPassword({
      email: toAuthEmail(email),
      password,
    })

    console.log('AUTH USER:', data?.user)
    console.log('AUTH USER ID:', data?.user?.id)

    if (error || !data?.user) {
      setIsLoading(false)
      setErrorMessage(
        error?.message === 'Invalid login credentials'
          ? 'Matrícula o contraseña incorrectas.'
          : 'No se pudo iniciar sesión. Revisa tu conexión e inténtalo de nuevo.'
      )
      return
    }

    if (!isModerator) {
      onLogin(rememberMe)
      setIsLoading(false)
      return
    }

    const { data: moderator, error: modError } = await supabase
      .from('mods')
      .select('*')
      .eq('user_id', data.user.id)
      .maybeSingle()

    console.log('MODERATOR:', moderator)
    console.log('MOD ERROR:', modError)

    if (modError) {
      try { sessionStorage.setItem('login-error', `No se pudo verificar permisos: ${modError.message}`) } catch { /* ignore */ }
      await supabase.auth.signOut()
      setIsLoading(false)
      setErrorMessage(`No se pudo verificar permisos: ${modError.message}`)
      return
    }

    if (!moderator) {
      try { sessionStorage.setItem('login-error', 'No tienes permisos de moderador') } catch { /* ignore */ }
      await supabase.auth.signOut()
      setIsLoading(false)
      setErrorMessage('No tienes permisos de moderador')
      return
    }

    onLogin(rememberMe)
    setIsLoading(false)
    router.push('/moderation')
  }

  const openInfo = (key: keyof typeof infoContent) => {
    setInfoModal(key)
    setInfoOpen(true)
  }

  return (
    <div className="relative flex min-h-screen min-h-[100dvh] flex-col justify-between overflow-x-hidden overflow-y-auto bg-slate-950 text-foreground selection:bg-primary selection:text-primary-foreground">
      {/* Capa de fondo verde esmeralda (Estudiantes) */}
      <div
        className={`pointer-events-none fixed inset-0 bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-950 transition-opacity duration-700 ease-in-out ${isModerator ? 'opacity-0' : 'opacity-100'
          }`}
      >
        <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.16),transparent_60%)]" />
        <div className="absolute -top-32 left-1/4 size-96 animate-float-slow rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="absolute right-1/4 -bottom-24 size-80 animate-float-slow rounded-full bg-teal-400/10 blur-3xl" />
      </div>

      {/* Capa de fondo azul navy (Moderadores) */}
      <div
        className={`pointer-events-none fixed inset-0 bg-gradient-to-br from-[#020b18] via-[#071b3b] to-[#0b275b] transition-opacity duration-700 ease-in-out ${isModerator ? 'opacity-100' : 'opacity-0'
          }`}
      >
        <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.18),transparent_60%)]" />
        <div className="absolute -top-32 left-1/4 size-96 animate-float-slow rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute right-1/4 -bottom-24 size-80 animate-float-slow rounded-full bg-indigo-500/15 blur-3xl" />
      </div>

      {/* Fondo con efecto de partículas Plexus animado */}
      <PlexusEffect colorMode={isModerator ? 'navy' : 'emerald'} />

      {/* Contenedor centralizado para el panel de credenciales */}
      <main className="relative z-10 my-auto flex flex-1 items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md">

          {/* Tarjeta de login centrada */}
          <Card className="relative gap-6 py-6  sm:py-8 [--card-spacing:--spacing(6)] sm:[--card-spacing:--spacing(8)]">


            {/* Cabecera con el logo oficial */}
            <CardHeader className="justify-items-center text-center">
              <div
                role="tablist"
                aria-label="Seleccionar modo de acceso"
                className="mb-4 inline-flex items-center rounded-full border border-slate-200 bg-white p-1 shadow-xs"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isModerator}
                  onClick={() => setIsModerator(false)}
                  className={`rounded-full px-4 py-1.5 text-xs transition-all duration-300 cursor-pointer select-none ${!isModerator
                    ? 'bg-emerald-600 text-white font-semibold shadow-xs'
                    : 'bg-white text-emerald-600 font-medium hover:bg-emerald-50/70'
                    }`}
                >
                  Estudiantes
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isModerator}
                  onClick={() => setIsModerator(true)}
                  className={`rounded-full px-4 py-1.5 text-xs transition-all duration-300 cursor-pointer select-none ${isModerator
                    ? 'bg-blue-600 text-white font-semibold shadow-xs'
                    : 'bg-white text-blue-600 font-medium hover:bg-blue-50/70'
                    }`}
                >
                  Moderadores
                </button>
              </div>

              <img
                src="/media/logo.webp"
                alt="Logo Universidad Tecnológica del Oriente de Michoacán"
                className="mb-3 h-14 w-auto max-w-[210px] object-contain sm:h-16"
              />
              <h1 className="text-2xl font-semibold tracking-tight">Iniciar sesión</h1>
              <h1 className="text-sm text-muted-foreground">Para continuar ingresa con tu matrícula y contraseña</h1>
            </CardHeader>

            <CardContent className="flex flex-col gap-6">
              {/* Alerta de error */}
              {errorMessage && (
                <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Formulario */}
              <form onSubmit={handleLogin} className="grid gap-4">
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="login-email"
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Matrícula"
                    aria-label="Matrícula"
                    className={`h-10 pl-9 transition-colors duration-300 ${isModerator ? 'focus-visible:border-blue-600 focus-visible:ring-blue-500/50' : ''
                      }`}
                    autoComplete="username"
                  />
                </div>

                <div className="grid gap-1.5">
                  <div className="relative">
                    <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Contraseña"
                      aria-label="Contraseña"
                      className={`h-10 pr-10 pl-9 transition-colors duration-300 ${isModerator ? 'focus-visible:border-blue-600 focus-visible:ring-blue-500/50' : ''
                        }`}
                      autoComplete="current-password"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground"
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      aria-pressed={showPassword}
                    >
                      {showPassword ? <EyeOff /> : <Eye />}
                    </Button>
                  </div>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="link"
                      size="xs"
                      className={`h-auto px-0 text-xs transition-colors duration-500 ${isModerator ? 'text-blue-600 hover:text-blue-500' : ''
                        }`}
                      onClick={() => setForgotModal(true)}
                    >
                      ¿Olvidaste tu contraseña?
                    </Button>
                  </div>
                </div>

                <Label className="cursor-pointer font-normal text-muted-foreground">
                  <Checkbox
                    checked={rememberMe}
                    onCheckedChange={(checked) => setRememberMe(checked)}
                    className={
                      isModerator
                        ? 'data-checked:border-blue-600 data-checked:bg-blue-600 dark:data-checked:bg-blue-600 group-has-[:focus-visible]/field-label:data-checked:border-blue-600 focus-visible:border-blue-600 focus-visible:ring-blue-500/50'
                        : ''
                    }
                  />
                  Recordarme en este equipo
                </Label>

                <Button
                  type="submit"
                  size="lg"
                  disabled={isLoading}
                  className={`mt-2 h-10 w-full transition-colors duration-500 ${isModerator ? 'bg-blue-600 hover:bg-blue-700 text-white' : ''
                    }`}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="animate-spin" /> Iniciando sesión...
                    </>
                  ) : (
                    <>
                      Ingresar a Wiki UTOM <ArrowRight />
                    </>
                  )}
                </Button>
              </form>

              <Separator />

              <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className={`size-3.5 transition-colors duration-500 ${isModerator ? 'text-blue-500' : 'text-primary'}`} />
                <span>Autenticación institucional de la comunidad UTOM</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Pie de página institucional */}
      <footer
        className={`relative z-10 border-t px-4 py-3.5 text-center text-xs transition-colors duration-700 ${isModerator
          ? 'border-blue-300/10 text-blue-200/60'
          : 'border-emerald-300/10 text-emerald-200/60'
          }`}
      >
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 sm:flex-row">
          <span>Universidad Tecnológica del Oriente de Michoacán · Wiki UTOM</span>
          <div className="flex items-center gap-1 text-[11px]">
            <Button
              variant="link"
              size="xs"
              className={`transition-colors duration-700 ${isModerator
                ? 'text-blue-200/60 hover:text-blue-300'
                : 'text-emerald-200/60 hover:text-emerald-300'
                }`}
              onClick={() => openInfo('rules')}
            >
              Guía de convivencia
            </Button>
            <span aria-hidden="true">·</span>
            <Button
              variant="link"
              size="xs"
              className={`transition-colors duration-700 ${isModerator
                ? 'text-blue-200/60 hover:text-blue-300'
                : 'text-emerald-200/60 hover:text-emerald-300'
                }`}
              onClick={() => openInfo('privacy')}
            >
              Privacidad
            </Button>
          </div>
        </div>
      </footer>

      {/* Diálogo: Recuperación de contraseña */}
      <Dialog open={forgotModal} onOpenChange={(open) => setForgotModal(open)}>
        <DialogContent>
          <DialogHeader>
            <div className={`mb-1 flex size-10 items-center justify-center rounded-lg transition-colors duration-500 ${isModerator ? 'bg-blue-600/10 text-blue-600' : 'bg-primary/10 text-primary'}`}>
              <HelpCircle className="size-5" />
            </div>
            <DialogTitle>Recuperar contraseña</DialogTitle>
            <DialogDescription>
              Tu cuenta usa un correo interno de la plataforma, así que no podemos enviarte un enlace.
            </DialogDescription>
          </DialogHeader>

          <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
            <li className="flex gap-2">
              <CheckCircle2 className={`mt-0.5 size-3.5 shrink-0 transition-colors duration-500 ${isModerator ? 'text-blue-600' : 'text-primary'}`} />
              <span>Si aún no la cambias, tu contraseña es tu matrícula (por ejemplo UTOM2413TIID).</span>
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className={`mt-0.5 size-3.5 shrink-0 transition-colors duration-500 ${isModerator ? 'text-blue-600' : 'text-primary'}`} />
              <span>Si ya la cambiaste y no la recuerdas, pide a la administración de Wiki UTOM que la restablezca.</span>
            </li>
          </ul>
          <DialogFooter>
            <DialogClose render={<Button className={isModerator ? 'bg-blue-600 hover:bg-blue-700 text-white' : ''} />}>Entendido</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo: Guía de convivencia / Privacidad */}
      <Dialog open={infoOpen} onOpenChange={(open) => setInfoOpen(open)}>
        <DialogContent>
          <DialogHeader>
            <div className={`mb-1 flex size-10 items-center justify-center rounded-lg transition-colors duration-500 ${isModerator ? 'bg-blue-600/10 text-blue-600' : 'bg-primary/10 text-primary'}`}>
              <ShieldCheck className="size-5" />
            </div>
            <DialogTitle>{infoContent[infoModal].title}</DialogTitle>
          </DialogHeader>
          <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
            {infoContent[infoModal].items.map((item) => (
              <li key={item} className="flex gap-2">
                <CheckCircle2 className={`mt-0.5 size-3.5 shrink-0 transition-colors duration-500 ${isModerator ? 'text-blue-600' : 'text-primary'}`} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <DialogClose render={<Button className={isModerator ? 'bg-blue-600 hover:bg-blue-700 text-white' : ''} />}>Entendido</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
