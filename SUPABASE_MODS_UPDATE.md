# Sistema de Moderación por Reportes - Wiki UTOM

## Objetivo

Implementar un sistema de moderación comunitaria donde los usuarios puedan reportar publicaciones. Cuando un post acumule 3 reportes, será ocultado automáticamente y enviado a una cola de revisión para moderadores.

---

# 1. Modificar la tabla Threads

Agregar campos para controlar el estado de moderación y el historial de acciones.

```sql
ALTER TABLE public.threads
ADD COLUMN status TEXT NOT NULL DEFAULT 'active'
CHECK (status IN ('active', 'review', 'suspended', 'deleted'));

ALTER TABLE public.threads
ADD COLUMN reports_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.threads
ADD COLUMN suspended_at TIMESTAMPTZ;

ALTER TABLE public.threads
ADD COLUMN moderated_by UUID REFERENCES auth.users(id);

ALTER TABLE public.threads
ADD COLUMN moderation_reason TEXT;
```

## Estados

| Estado | Descripción |
|----------|----------|
| active | Publicación visible |
| review | En revisión por moderadores |
| suspended | Suspendida temporalmente |
| deleted | Eliminada definitivamente |

---

# 2. Crear tabla Thread Reports

Registrar quién reportó cada publicación y su motivo.

```sql
CREATE TABLE public.thread_reports (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    thread_id BIGINT NOT NULL
        REFERENCES public.threads(id)
        ON DELETE CASCADE,

    reported_by UUID NOT NULL
        REFERENCES public.profiles(id)
        ON DELETE CASCADE,

    reason TEXT NOT NULL,

    description TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE(thread_id, reported_by)
);
```

## Motivos de reporte sugeridos

- Spam
- Lenguaje ofensivo
- Información falsa
- Acoso
- Contenido inapropiado
- Otro

---

# 3. Trigger para actualizar contador de reportes

Mantener sincronizado el campo `reports_count` de los hilos.

```sql
CREATE OR REPLACE FUNCTION public.update_thread_reports()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_count INTEGER;
BEGIN

    SELECT COUNT(*)
    INTO v_count
    FROM public*thread_reports
    WHERE thread_id*= NEW.thread_id;

    UPDATE publi*.threads
    SET reports_count = v*count
    WHERE id = NEW.thread_id*

    RETURN NEW;
END;
$$;
```

``*sql
CREATE TRIGGER on_thread_repor*
AFTER INSERT ON public.thread_rep*rts
FOR EACH ROW
EXECUTE FUNCTION *ublic.update_thread_reports();
```*
---

# 4. Suspensión automática p*r límite de reportes

Cuando una p*blicación alcance 3 reportes se en*iará automáticamente a revisión.

*``sql
CREATE OR REPLACE FUNCTION p*blic.auto_suspend_thread()
RETURNS*TRIGGER
LANGUAGE plpgsql
AS $$
BEG*N

    IF NEW.reports_count >= 3
 *     AND NEW.status = 'active'
   *THEN

        UPDATE public.thread*
        SET
            status = *review',
            suspended_at * now()
        WHERE id = NEW.id;
*    END IF;

    RETURN NEW;
END;
*$;
```

```sql
CREATE TRIGGER on_r*ports_threshold
AFTER UPDATE OF re*orts_count
ON public.threads
FOR E*CH ROW
EXECUTE FUNCTION public.aut*_suspend_thread();
```

---

# 5. *otificar automáticamente a los mod*radores

Agregar un nuevo tipo de *otificación.

```sql
ALTER TYPE pu*lic.tipo_notificacion
ADD VALUE 'r*port';
```

Crear función encargad* de enviar alertas.

```sql
CREATE*OR REPLACE FUNCTION public.notify_*ods_on_report()
RETURNS TRIGGER
LA*GUAGE plpgsql
AS $$
BEGIN

    IF *EW.status = 'review' THEN

       *INSERT INTO public.notifications (*            user_id,
            t*pe,
            title,
           *description,
            thread_id*        )
        SELECT
         *  m.id,
            'report',
    *       'Post reportado',
         *  'Una publicación alcanzó el lími*e de reportes.',
            NEW.i*
        FROM public.mods m;

    *ND IF;

    RETURN NEW;
END;
$$;
`*`

```sql
CREATE TRIGGER on_thread*review
AFTER UPDATE OF status
ON p*blic.threads
FOR EACH ROW
EXECUTE *UNCTION public.notify_mods_on_repo*t();
```

---

# 6. Crear vista de*cola de moderación

Vista optimiza*a para el panel administrativo.

`*`sql
CREATE VIEW public.moderation*queue AS
SELECT
    t.id,
    t.ti*le,
    t.body,
    t.category,
  * t.status,
    t.reports_count,
  * t.created_at,
    t.suspended_at,*
    p.id AS author_id,
    p.stud*nt_id,
    p.display_name,
    p.f*ll_name,
    p.career

FROM public*threads t
JOIN public.profiles p
O* p.id = t.author_id

WHERE t.statu* = 'review';
```

## Consulta prin*ipal

```sql
SELECT *
FROM public.*oderation_queue
ORDER BY suspended*at DESC;
```

---

# 7. Aprobar nu*vamente una publicación

Permitir *ue los moderadores reactiven publi*aciones legítimas.

```sql
UPDATE *ublic.threads
SET
    status = 'ac*ive',
    reports_count = 0,
    s*spended_at = NULL,
    moderated_b* = auth.uid(),
    moderation_reas*n = 'Aprobado por moderación'
WHER* id = :thread_id;
```

Eliminar el*historial de reportes:

```sql
DEL*TE FROM public.thread_reports
WHER* thread_id = :thread_id;
```

---
*# 8. Eliminar una publicación

Si *l moderador determina que el conte*ido viola las reglas.

## Opción 1* Eliminación lógica

```sql
UPDATE*public.threads
SET
    status = 'd*leted',
    moderated_by = auth.ui*(),
    moderation_reason = 'Conte*ido eliminado por incumplir las re*las'
WHERE id = :thread_id;
```

#* Opción 2: Eliminación física

```*ql
DELETE FROM public.threads
WHER* id = :thread_id;
```

---

# 9. A*tualizar políticas de lectura (RLS*

Actualmente todos los hilos son *isibles.

Eliminar la política act*al:

```sql
DROP POLICY "Hilos vis*bles para usuarios autenticados"
O* public.threads;
```

Crear nueva *olítica:

```sql
CREATE POLICY "Hi*os activos visibles"
ON public.thr*ads
FOR SELECT
TO authenticated
US*NG (
    status = 'active'
);
```
*## Resultado

Los usuarios normale*:

✅ Ven únicamente publicaciones *ctivas.

❌ No pueden acceder a pub*icaciones en revisión.

❌ No puede* acceder a publicaciones eliminada*.

✅ Los moderadores pueden accede* mediante la vista `moderation_que*e`.

---

# RLS para la tabla mods y acceso de moderadores

Para que el login de moderadores funcione, la tabla `mods` debe permitir que un usuario autenticado lea su propio registro:

```sql
ALTER TABLE public.mods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Mods leen su propio registro"
  ON public.mods FOR SELECT TO authenticated
  USING (user_id = auth.uid());
```

## Función auxiliar: is_moderator()

Verifica si el usuario autenticado tiene un registro en la tabla `mods`.

```sql
CREATE OR REPLACE FUNCTION public.is_moderator()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM public.mods WHERE user_id = auth.uid());
$$;
```

## Política de lectura de threads

Los usuarios normales ven únicamente publicaciones con `status = 'active'`.
Los moderadores pueden leer publicaciones en cualquier estado (`review`, `suspended`, `deleted`).

```sql
DROP POLICY IF EXISTS "Hilos activos visibles" ON public.threads;
DROP POLICY IF EXISTS "Hilos visibles según rol" ON public.threads;

CREATE POLICY "Hilos visibles según rol"
  ON public.threads FOR SELECT TO authenticated
  USING (
    status = 'active'
    OR public.is_moderator()
  );
```

Y para que los moderadores puedan leer los reportes:

```sql
ALTER TABLE public.thread_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Mods leen reportes"
  ON public.thread_reports FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.mods WHERE user_id = auth.uid()));
```

Y para que cualquier usuario autenticado pueda reportar una publicación (un reporte por usuario y hilo):

```sql
CREATE POLICY "Usuarios crean reportes"
  ON public.thread_reports FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = reported_by);
```

# Flujo completo del sis*ema

```text
