'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

interface ModThread {
  id: number
  title: string
  body: string
  category: string
  status: string
  reports_count: number
  suspended_at: string | null
  created_at: string
  author_id: string
  author_name?: string
  author_career?: string
  author_student_id?: string
}

interface Report {
  id: number
  thread_id: number
  reported_by: string
  reason: string
  description: string | null
  created_at: string
  reporter_name?: string
}

interface ModPerms {
  can_delete_threads: boolean
  can_delete_comments: boolean
  can_suspend_users: boolean
}

const STATUS_TABS = [
  { key: 'review', label: 'En revisión' },
  { key: 'suspended', label: 'Suspendidas' },
  { key: 'deleted', label: 'Eliminadas' },
]

export default function ModerationPage() {
  const router = useRouter()
  const supabase = createClient()

  const [loading, setLoading] = useState(true)
  const [allowed, setAllowed] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [perms, setPerms] = useState<ModPerms | null>(null)

  const [statusFilter, setStatusFilter] = useState('review')
  const [threads, setThreads] = useState<ModThread[]>([])
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState<number | null>(null)

  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [reports, setReports] = useState<Record<number, Report[]>>({})
  const [reportsLoading, setReportsLoading] = useState<number | null>(null)

  // Verificar sesión y permisos de moderador
  useEffect(() => {
    const check = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.replace('/')
        return
      }
      const { data: moderator } = await supabase
        .from('mods')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle()

      if (!moderator) {
        await supabase.auth.signOut()
        router.replace('/')
        return
      }
      setUserId(session.user.id)
      setPerms({
        can_delete_threads: moderator.can_delete_threads ?? true,
        can_delete_comments: moderator.can_delete_comments ?? true,
        can_suspend_users: moderator.can_suspend_users ?? false,
      })
      setAllowed(true)
      setLoading(false)
    }
    check()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadThreads = async (status: string) => {
    console.log('STATUS FILTER:', status)
    setLoading(true)
    setFetchError(null)
    try {
      const { data, error } = await supabase
        .from('threads')
        .select(`
          id,
          title,
          body,
          category,
          status,
          reports_count,
          suspended_at,
          created_at,
          author_id,
          author:profiles!threads_author_id_fkey(
            display_name,
            career,
            student_id
          )
        `)
        .eq('status', status)
        .order('suspended_at', { ascending: false, nullsFirst: false })

      console.log('THREADS DATA:', data)
      console.log('THREADS ERROR:', error)

      if (error) {
        console.error('SUPABASE ERROR:', error)
        // Consulta simple SIN joins para verificar que los datos llegan.
        const { data: simpleData, error: simpleError } = await supabase
          .from('threads')
          .select('*')
          .eq('status', status)
        console.log('SIMPLE THREADS DATA:', simpleData)
        console.log('SIMPLE THREADS ERROR:', simpleError)
        if (simpleError) {
          console.error('SIMPLE SUPABASE ERROR:', simpleError)
          throw simpleError
        }
        const mapped: ModThread[] = (simpleData || []).map((row: any) => ({
          id: row.id,
          title: row.title,
          body: row.body,
          category: row.category,
          status: row.status,
          reports_count: row.reports_count ?? 0,
          suspended_at: row.suspended_at,
          created_at: row.created_at,
          author_id: row.author_id,
          author_name: 'Usuario',
          author_career: undefined,
          author_student_id: undefined,
        }))
        setThreads(mapped)
        setFetchError('El join con profiles fallo; mostrando datos sin autor. Revisa el nombre del FK.')
        return
      }

      const mapped: ModThread[] = (data || []).map((row: any) => ({
        id: row.id,
        title: row.title,
        body: row.body,
        category: row.category,
        status: row.status,
        reports_count: row.reports_count ?? 0,
        suspended_at: row.suspended_at,
        created_at: row.created_at,
        author_id: row.author_id,
        author_name: row.author?.display_name ?? 'Usuario',
        author_career: row.author?.career,
        author_student_id: row.author?.student_id,
      }))
      setThreads(mapped)
    } catch (e: any) {
      console.error('LOAD THREADS EXCEPTION:', e)
      setFetchError(e?.message || 'No se pudieron cargar las publicaciones.')
      setThreads([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (allowed) loadThreads(statusFilter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allowed, statusFilter])

  const loadReports = async (threadId: number) => {
    if (reports[threadId]) return
    setReportsLoading(threadId)
    try {
      const { data, error } = await supabase
        .from('thread_reports')
        .select('id, thread_id, reported_by, reason, description, created_at, reporter:profiles!thread_reports_reported_by_fkey(display_name)')
        .eq('thread_id', threadId)
        .order('created_at', { ascending: false })
      if (error) throw error
      const mapped: Report[] = (data || []).map((r: any) => ({
        id: r.id,
        thread_id: r.thread_id,
        reported_by: r.reported_by,
        reason: r.reason,
        description: r.description,
        created_at: r.created_at,
        reporter_name: r.reporter?.display_name ?? 'Usuario',
      }))
      setReports((prev) => ({ ...prev, [threadId]: mapped }))
    } catch {
      setReports((prev) => ({ ...prev, [threadId]: [] }))
    } finally {
      setReportsLoading(null)
    }
  }

  const toggleExpand = (id: number) => {
    if (expandedId === id) {
      setExpandedId(null)
      return
    }
    setExpandedId(id)
    loadReports(id)
  }

  const handleApprove = async (thread: ModThread) => {
    if (!userId) return
    setActionLoading(thread.id)
    try {
      await supabase
        .from('threads')
        .update({
          status: 'active',
          reports_count: 0,
          suspended_at: null,
          moderated_by: userId,
          moderation_reason: 'Aprobado por moderacion',
        })
        .eq('id', thread.id)

      await supabase.from('thread_reports').delete().eq('thread_id', thread.id)

      setThreads((prev) => prev.filter((t) => t.id !== thread.id))
      if (expandedId === thread.id) setExpandedId(null)
    } catch {
      // ignore
    } finally {
      setActionLoading(null)
    }
  }

  const handleDelete = async (thread: ModThread, physical = false) => {
    if (!userId || !perms?.can_delete_threads) return
    if (!window.confirm(`Eliminar la publicacion "${thread.title}"?`)) return
    setActionLoading(thread.id)
    try {
      if (physical) {
        await supabase.from('threads').delete().eq('id', thread.id)
      } else {
        await supabase
          .from('threads')
          .update({
            status: 'deleted',
            moderated_by: userId,
            moderation_reason: 'Contenido eliminado por incumplir las reglas',
          })
          .eq('id', thread.id)
      }
      setThreads((prev) => prev.filter((t) => t.id !== thread.id))
      if (expandedId === thread.id) setExpandedId(null)
    } catch {
      // ignore
    } finally {
      setActionLoading(null)
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.replace('/')
  }

  if (loading && !allowed) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted-foreground">Verificando permisos...</p>
      </div>
    )
  }

  if (!allowed) return null

  return (
    <div className="min-h-screen bg-muted/40">
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <h1 className="text-lg font-semibold">Panel de moderación</h1>
          <Button variant="outline" size="sm" onClick={handleLogout}>
            Cerrar sesión
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        <div className="mb-6 flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => (
            <Button
              key={tab.key}
              variant={statusFilter === tab.key ? 'default' : 'outline'}
              size="sm"
              onClick={() => setStatusFilter(tab.key)}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        {fetchError && (
          <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {fetchError}
          </div>
        )}

        <div className="mb-4 rounded-lg border bg-background p-3 text-xs">
          <p>Total registros recibidos: {threads.length}</p>
          <pre className="mt-2 max-h-60 overflow-auto">{JSON.stringify(threads, null, 2)}</pre>
        </div>

        {loading ? (
          <p className="text-sm text-muted-foreground">Cargando publicaciones...</p>
        ) : threads.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No hay publicaciones en este estado.
            </CardContent>
          </Card>
        ) : (
          <div className="flex flex-col gap-4">
            {threads.map((thread) => {
              const isExpanded = expandedId === thread.id
              const threadReports = reports[thread.id] || []
              return (
                <Card key={thread.id} className="overflow-hidden">
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <CardTitle className="text-base leading-snug">{thread.title}</CardTitle>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>{thread.author_name}</span>
                          {thread.author_career && <Badge variant="secondary">{thread.author_career}</Badge>}
                          <span>· {thread.category}</span>
                          {thread.reports_count > 0 && (
                            <Badge variant="destructive">{thread.reports_count} reportes</Badge>
                          )}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleExpand(thread.id)}
                      >
                        {isExpanded ? 'Ocultar' : 'Ver detalles'}
                      </Button>
                    </div>
                  </CardHeader>

                  <CardContent className="flex flex-col gap-3">
                    <p className="line-clamp-3 text-sm text-muted-foreground">{thread.body}</p>

                    {isExpanded && (
                      <>
                        <Separator />
                        <div>
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Reportes recibidos
                          </p>
                          {reportsLoading === thread.id ? (
                            <p className="text-xs text-muted-foreground">Cargando reportes...</p>
                          ) : threadReports.length === 0 ? (
                            <p className="text-xs text-muted-foreground">Sin reportes registrados.</p>
                          ) : (
                            <ul className="flex flex-col gap-2">
                              {threadReports.map((r) => (
                                <li key={r.id} className="rounded-md border bg-muted/40 p-2 text-xs">
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline" className="text-[10px]">{r.reason}</Badge>
                                    <span className="text-muted-foreground">{r.reporter_name}</span>
                                    <span className="ml-auto text-muted-foreground">
                                      {new Date(r.created_at).toLocaleDateString('es-MX')}
                                    </span>
                                  </div>
                                  {r.description && (
                                    <p className="mt-1 text-muted-foreground">{r.description}</p>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <Separator />
                        <div className="flex flex-wrap gap-2">
                          {statusFilter !== 'active' && (
                            <Button
                              size="sm"
                              disabled={actionLoading === thread.id}
                              onClick={() => handleApprove(thread)}
                            >
                              {actionLoading === thread.id ? 'Procesando...' : 'Aprobar'}
                            </Button>
                          )}
                          {perms?.can_delete_threads && (
                            <>
                              <Button
                                size="sm"
                                variant="destructive"
                                disabled={actionLoading === thread.id}
                                onClick={() => handleDelete(thread, false)}
                              >
                                Eliminar
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={actionLoading === thread.id}
                                onClick={() => handleDelete(thread, true)}
                              >
                                Eliminar definitivamente
                              </Button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}