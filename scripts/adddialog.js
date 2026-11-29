const fs = require('fs');
const p = 'app/moderation/page.tsx';
const s = fs.readFileSync(p, 'utf8');
const marker = '      </main>';
const idx = s.indexOf(marker);
const dialog = [
  '        <Dialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open) setDeleteTarget(null) }}>',
  '          <DialogContent>',
  '            <DialogHeader>',
  '              <DialogTitle>Confirmar eliminacion</DialogTitle>',
  '              <DialogDescription>',
  '                {deleteTarget ? "Eliminar la publicacion \\"" + deleteTarget.title + "\\"? Esta accion no se puede deshacer." : ""}',
  '              </DialogDescription>',
  '            </DialogHeader>',
  '            <DialogFooter>',
  '              <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button>',
  '              <Button variant="destructive" onClick={confirmDelete} disabled={actionLoading !== null}>',
  '                {actionLoading !== null ? "Eliminando..." : "Eliminar"}',
  '              </Button>',
  '            </DialogFooter>',
  '          </DialogContent>',
  '        </Dialog>',
  '',
].join('\n');
const out = s.slice(0, idx) + dialog + s.slice(idx);
fs.writeFileSync(p, out, 'utf8');
console.log('done');