import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Plus, Pencil, Trash2, CalendarClock } from 'lucide-react';
import useUrlState from '@/hooks/useUrlState';
import { toast } from 'sonner';
import ExportButtons from '@/components/ExportButtons';

const WORK_TYPES = ['Installation', 'Attended Maintenance'];

const empty = {
  claimant_name: '',
  claimant_department: '',
  work_date: '',
  work_type: '',
  unit: 'Hours',
  claimed: '',
  replacement_date: '',
  replacement: '',
  notes: ''
};

export default function OffDayClaims() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [search, setSearch] = useUrlState('q', '');
  const [typeFilter, setTypeFilter] = useUrlState('type', 'all');

  const { data: records = [], isLoading } = useQuery({
    queryKey: ['offDayClaims'],
    queryFn: () => base44.entities.OffDayClaim.list()
  });

  const { data: staff = [] } = useQuery({
    queryKey: ['staff'],
    queryFn: () => base44.entities.StaffMember.list()
  });

  const save = useMutation({
    mutationFn: (data) => editId
      ? base44.entities.OffDayClaim.update(editId, data)
      : base44.entities.OffDayClaim.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offDayClaims'] });
      setOpen(false);
      toast.success(editId ? 'Off day claim updated' : 'Off day claim added');
    },
    onError: (err) => toast.error(err?.message || 'Failed to save')
  });

  const remove = useMutation({
    mutationFn: (id) => base44.entities.OffDayClaim.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offDayClaims'] });
      toast.success('Off day claim deleted');
    },
    onError: (err) => toast.error(err?.message || 'Failed to delete')
  });

  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const openNew = () => { setForm(empty); setEditId(null); setOpen(true); };
  const openEdit = (r) => { setForm({ ...empty, ...r }); setEditId(r.id); setOpen(true); };

  const handleSave = () => {
    if (!form.claimant_name.trim()) { toast.error('Claimant is required'); return; }
    if (!form.work_date) { toast.error('Work date is required'); return; }
    save.mutate({
      ...form,
      claimed: parseFloat(form.claimed) || 0,
      replacement: parseFloat(form.replacement) || 0
    });
  };

  const handleDelete = (r) => {
    if (window.confirm(`Delete this off day claim for ${r.claimant_name}?`)) remove.mutate(r.id);
  };

  const sorted = [...records].sort((a, b) => String(b.work_date || '').localeCompare(String(a.work_date || '')));
  const query = search.trim().toLowerCase();
  const filtered = sorted.filter((r) => {
    const matchType = typeFilter === 'all' || r.work_type === typeFilter;
    const matchSearch = !query || [r.claimant_name, r.claimant_department, r.notes]
      .some((v) => String(v || '').toLowerCase().includes(query));
    return matchType && matchSearch;
  });

  const totalClaimed = filtered.reduce((s, r) => s + (parseFloat(r.claimed) || 0), 0);
  const totalReplacement = filtered.reduce((s, r) => s + (parseFloat(r.replacement) || 0), 0);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold font-heading">Off Day &amp; Hours Claims</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {records.length} record{records.length === 1 ? '' : 's'} · time claimed for weekends and public holidays
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ExportButtons
            data={filtered}
            fileName="off_day_claims"
            title="Off Day & Hours Claims"
            columns={[
              { header: 'Claimant', accessor: 'claimant_name' },
              { header: 'Department', accessor: 'claimant_department' },
              { header: 'Work Date', accessor: 'work_date' },
              { header: 'Work Type', accessor: 'work_type' },
              { header: 'Unit', accessor: (r) => r.unit || 'Hours' },
              { header: 'Claimed', accessor: (r) => r.claimed || 0 },
              { header: 'Replacement Date', accessor: 'replacement_date' },
              { header: 'Replacement', accessor: (r) => r.replacement || 0 },
              { header: 'Notes', accessor: 'notes' }
            ]}
          />
          <Button onClick={openNew} className="gap-2"><Plus size={16} /> Add Claim</Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search claimant, department or notes..."
          className="h-9 max-w-xs bg-background text-sm"
        />
        {['all', ...WORK_TYPES].map((t) => (
          <button
            key={t}
            onClick={() => setTypeFilter(t)}
            className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${typeFilter === t ? 'border-primary bg-primary/15 text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}>
            {t === 'all' ? 'All Types' : t}
          </button>
        ))}
      </div>

      <div className="bg-card border border-border rounded-xl overflow-x-auto">
        <table className="w-full min-w-[860px]">
          <thead>
            <tr className="border-b border-border">
              {['Claimant', 'Department', 'Work Date', 'Work Type', 'Unit', 'Claimed', 'Replacement Date', 'Replacement', 'Notes', ''].map((h) => (
                <th key={h} className="text-left px-4 py-3 text-xs font-mono text-muted-foreground uppercase tracking-wider whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading && (
              <tr><td colSpan={10} className="text-center py-12 text-muted-foreground text-sm">Loading...</td></tr>
            )}
            {!isLoading && filtered.length === 0 && (
              <tr>
                <td colSpan={10} className="text-center py-16">
                  <CalendarClock size={36} className="mx-auto text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">No off day claims recorded yet.</p>
                </td>
              </tr>
            )}
            {filtered.map((r) => (
              <tr key={r.id} className="hover:bg-muted/30 transition-colors group">
                <td className="px-4 py-3.5 text-sm font-medium">{r.claimant_name}</td>
                <td className="px-4 py-3.5 text-sm text-muted-foreground">{r.claimant_department || '—'}</td>
                <td className="px-4 py-3.5 text-sm font-mono text-muted-foreground">{r.work_date || '—'}</td>
                <td className="px-4 py-3.5 text-sm text-muted-foreground">{r.work_type || '—'}</td>
                <td className="px-4 py-3.5 text-sm text-muted-foreground">{r.unit || 'Hours'}</td>
                <td className="px-4 py-3.5 text-sm font-mono text-right">{r.claimed || 0}</td>
                <td className="px-4 py-3.5 text-sm font-mono text-muted-foreground">{r.replacement_date || '—'}</td>
                <td className="px-4 py-3.5 text-sm font-mono text-right">{r.replacement || 0}</td>
                <td className="px-4 py-3.5 text-sm text-muted-foreground max-w-[220px] truncate">{r.notes || '—'}</td>
                <td className="px-4 py-3.5">
                  <div className="flex gap-1 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(r)}><Pencil size={12} /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => handleDelete(r)}><Trash2 size={12} /></Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
          {filtered.length > 0 && (
            <tfoot>
              <tr className="border-t border-border">
                <td colSpan={5} className="px-4 py-3 text-xs font-mono uppercase tracking-wider text-muted-foreground">Total ({filtered.length})</td>
                <td className="px-4 py-3 text-sm font-mono font-semibold text-primary text-right">{totalClaimed}</td>
                <td className="px-4 py-3"></td>
                <td className="px-4 py-3 text-sm font-mono font-semibold text-primary text-right">{totalReplacement}</td>
                <td colSpan={2} className="px-4 py-3"></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editId ? 'Edit Off Day Claim' : 'New Off Day Claim'}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Claimant</Label>
              {staff.length > 0 ? (
                <Select value={form.claimant_name || undefined} onValueChange={(v) => {
                  const s = staff.find((m) => m.name === v);
                  setForm((f) => ({ ...f, claimant_name: v, claimant_department: s?.department || f.claimant_department }));
                }}>
                  <SelectTrigger className="bg-background text-sm"><SelectValue placeholder="Select staff..." /></SelectTrigger>
                  <SelectContent className="max-h-60 overflow-y-auto">
                    {staff.map((s) => <SelectItem key={s.id} value={s.name}>{s.name} ({s.role})</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : (
                <Input value={form.claimant_name} onChange={(e) => setF('claimant_name', e.target.value)} placeholder="Claimant name" className="bg-background text-sm" />
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Department</Label>
              <Input value={form.claimant_department} onChange={(e) => setF('claimant_department', e.target.value)} className="bg-background text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Work Date</Label>
              <Input type="date" value={form.work_date} onChange={(e) => setF('work_date', e.target.value)} className="bg-background text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Work Type</Label>
              <Select value={form.work_type || undefined} onValueChange={(v) => setF('work_type', v)}>
                <SelectTrigger className="bg-background text-sm"><SelectValue placeholder="Select type..." /></SelectTrigger>
                <SelectContent>
                  {WORK_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Unit</Label>
              <Select value={form.unit || 'Hours'} onValueChange={(v) => setF('unit', v)}>
                <SelectTrigger className="bg-background text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Hours">Hours</SelectItem>
                  <SelectItem value="Days">Days</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Claimed</Label>
              <Input type="number" min="0" step="0.5" value={form.claimed} onChange={(e) => setF('claimed', e.target.value)} className="bg-background text-sm text-right" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Replacement Date</Label>
              <Input type="date" value={form.replacement_date} onChange={(e) => setF('replacement_date', e.target.value)} className="bg-background text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Replacement</Label>
              <Input type="number" min="0" step="0.5" value={form.replacement} onChange={(e) => setF('replacement', e.target.value)} className="bg-background text-sm text-right" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-xs text-muted-foreground">Notes</Label>
              <Textarea value={form.notes} onChange={(e) => setF('notes', e.target.value)} rows={3} className="bg-background text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={save.isPending}>{save.isPending ? 'Saving...' : 'Save'}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}