const fs = require('fs');
const p = 'app/moderation/page.tsx';
const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
const newFunc = [
  '  const requestDelete = (thread: ModThread, physical = false) => {',
  '    if (!userId || !perms?.can_delete_threads) return',
  '    setDeleteTarget(thread)',
  '    setDeletePhysical(physical)',
  '  }',
  '',
  '  const confirmDelete = async () => {',
  '    if (!deleteTarget || !userId) return',
  '    const thread = deleteTarget',
  '    const physical = deletePhysical',
  '    setDeleteTarget(null)',
  '    setActionLoading(thread.id)',
  '    try {',
  '      if (physical) {',
  '        await supabase.from("threads").delete().eq("id", thread.id)',
  '      } else {',
  '        await supabase',
  '          .from("threads")',
  '          .update({',
  '            status: "deleted",',
  '            moderated_by: userId,',
  '            moderation_reason: "Contenido eliminado por incumplir las reglas",',
  '          })',
  '          .eq("id", thread.id)',
  '      }',
  '      setThreads((prev) => prev.filter((t) => t.id !== thread.id))',
  '      if (expandedId === thread.id) setExpandedId(null)',
  '    } catch {',
  '      // ignore',
  '    } finally {',
  '      setActionLoading(null)',
  '    }',
  '  }',
  '',
];
const start = 252, end = 277;
const rest = lines.slice(0, start).concat(newFunc).concat(lines.slice(end));
fs.writeFileSync(p, rest.join('\n'), 'utf8');
console.log('done');