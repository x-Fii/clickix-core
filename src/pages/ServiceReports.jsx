import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import StatusBadge from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Search, FileText, ClipboardList } from 'lucide-react';
import ExportButtons from '@/components/ExportButtons';
import { Badge } from '@/components/ui/badge';
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfYear, endOfYear, subDays, subMonths, isWithinInterval, parseISO } from 'date-fns';

const STATUSES = ['all', 'open', 'reported', 'resolved', 'escalated', 'quote', 'approved', 'schedule', 'complete', 'completed', 'billed', 'cancelled', 'l1Pending'];
const PERIODS = [
  { key: 'all', label: 'All Time' },
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: 'this_week', label: 'This Week' },
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'this_year', label: 'This Year' },
  { key: 'custom', label: 'Custom Range' },
];

function periodRange(period, customStart, customEnd) {
  if (period === 'all') return null;
  if (period === 'custom') {
    if (!customStart || !customEnd) return null;
    return {
      start: startOfDay(parseISO(customStart)),
      end: endOfDay(parseISO(customEnd)),
    };
  }
  const now = new Date();
  switch (period) {
    case 'today': return { start: startOfDay(now), end: endOfDay(now) };
    case '7d': return { start: startOfDay(subDays(now, 7)), end: endOfDay(now) };
    case '30d': return { start: startOfDay(subDays(now, 30)), end: endOfDay(now) };
    case 'this_week': return { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) };
    case 'this_month': return { start: startOfMonth(now), end: endOfMonth(now) };
    case 'last_month': return { start: startOfMonth(subMonths(now, 1)), end: endOfMonth(subMonths(now, 1)) };
    case 'this_year': return { start: startOfYear(now), end: endOfYear(now) };
    default: return null;
  }
}

export default function ServiceReports() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');
  const [clientFilter, setClientFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [responseIdFilter, setResponseIdFilter] = useState('');

  const { data: reports = [], isLoading } = useQuery({
    queryKey: ['service-reports'],
    queryFn: () => base44.entities.ServiceReport.list('-l1_submitted_at', 2000)
  });

  const { data: clients = [] } = useQuery({
    queryKey: ['clients'],
    queryFn: () => base44.entities.Client.list()
  });

  const range = periodRange(periodFilter, customStart, customEnd);
  const inPeriod = (r) => {
    if (!range) return true;
    const d = r.l1_submitted_at ? parseISO(r.l1_submitted_at) : null;
    return d && isWithinInterval(d, range);
  };

  const filtered = reports.filter((r) => {
    const matchStatus = statusFilter === 'all' ? true
      : statusFilter === 'open' ? !['resolved', 'complete', 'billed', 'cancelled'].includes(r.status)
      : statusFilter === 'completed' ? ['complete', 'billed'].includes(r.status)
      : statusFilter === 'l1Pending' ? r.l1_status === 'pending'
      : r.status === statusFilter;
    const matchClient = clientFilter === 'all' || r.client_id === clientFilter;
    const matchPeriod = inPeriod(r);
    const q = search.toLowerCase();
    const matchSearch = !q || [r.running_number, r.client_name, r.site_name, r.reported_by, r.do_number].
    some((f) => f?.toLowerCase().includes(q));
    const matchResponseId = !responseIdFilter || (r.whatsapp_response_id || '').toLowerCase().includes(responseIdFilter.toLowerCase());
    return matchStatus && matchClient && matchPeriod && matchSearch && matchResponseId;
  });

  // Base set for counts: respect client & period filters (status counts stay relative to that set)
  const scoped = reports.filter((r) => {
    const matchClient = clientFilter === 'all' || r.client_id === clientFilter;
    const matchPeriod = inPeriod(r);
    return matchClient && matchPeriod;
  });
  const counts = {
    all: scoped.length,
    reported: scoped.filter((r) => r.status === 'reported').length,
    resolved: scoped.filter((r) => r.status === 'resolved').length,
    escalated: scoped.filter((r) => r.status === 'escalated').length,
    quote: scoped.filter((r) => r.status === 'quote').length,
    approved: scoped.filter((r) => r.status === 'approved').length,
    schedule: scoped.filter((r) => r.status === 'schedule').length,
    complete: scoped.filter((r) => r.status === 'complete').length,
    billed: scoped.filter((r) => r.status === 'billed').length,
    cancelled: scoped.filter((r) => r.status === 'cancelled').length,
    l1Pending: scoped.filter((r) => r.l1_status === 'pending').length,
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold font-heading flex items-center gap-2">
            <ClipboardList size={22} className="text-primary" /> Service Reports
          </h1>
          <p className="text-sm text-muted-foreground mt-1">L1 remote support &amp; L2 onsite service records</p>
        </div>
        <div className="flex items-center gap-2">
          <ExportButtons
            data={filtered}
            fileName="service_reports"
            title="Service Reports"
            columns={[
              { header: 'Report No.', accessor: 'running_number' },
              { header: 'Response ID', accessor: 'whatsapp_response_id' },
              { header: 'Issue Pillar', accessor: (r) => (Array.isArray(r.l1_issue_pillar) ? r.l1_issue_pillar.filter(Boolean).join(', ') : '') },
              { header: 'Issue Type', accessor: (r) => r.l1_issue_type || '' },
              { header: 'DO No.', accessor: (r) => (r.status === 'resolved' ? 'N/A' : (r.do_number || '')) },
              { header: 'Work Order No.', accessor: (r) => (r.status === 'resolved' ? 'N/A' : (r.l2_work_order_number || '')) },
              { header: 'Client', accessor: 'client_name' },
              { header: 'Site', accessor: 'site_name' },
              { header: 'Reported By', accessor: 'reported_by' },
              { header: 'Status', accessor: 'status' },
              { header: 'Date', accessor: (r) => (r.l1_submitted_at ? r.l1_submitted_at.slice(0, 10) : '') },
            ]}
          />
          <Link to="/reports/new">
            <Button className="gap-2"><Plus size={16} /> New Report</Button>
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between">
        <p className="text-xs text-muted-foreground font-mono uppercase tracking-wider">Total</p>
        <p className="text-2xl font-bold font-mono text-foreground">{counts.all}</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
        { label: 'L1 Pending', value: counts.l1Pending, color: 'text-cyan-400', filter: 'l1Pending' },
        { label: 'Resolved At L1',  value: counts.resolved,  color: 'text-teal-400', filter: 'resolved' },
        { label: 'Escalated', value: counts.escalated, color: 'text-amber-400', filter: 'escalated' },
        { label: 'Quote',     value: counts.quote,     color: 'text-yellow-400', filter: 'quote' },
        { label: 'Approved',  value: counts.approved,  color: 'text-purple-400', filter: 'approved' },
        { label: 'Schedule',  value: counts.schedule,  color: 'text-blue-400', filter: 'schedule' },
        { label: 'Complete',  value: counts.complete,  color: 'text-emerald-400', filter: 'complete' },
        { label: 'Billed',    value: counts.billed,    color: 'text-pink-400', filter: 'billed' },
        { label: 'Cancelled', value: counts.cancelled, color: 'text-red-400', filter: 'cancelled' },
        ].map((s) =>
        <div key={s.label} onClick={() => setStatusFilter(s.filter)} className={`bg-card border rounded-xl p-4 cursor-pointer transition-colors hover:border-primary/50 ${statusFilter === s.filter ? 'border-primary ring-1 ring-primary/30' : 'border-border'}`}>
            <p className="text-xs text-muted-foreground font-mono uppercase tracking-wider">{s.label}</p>
            <p className={`text-2xl font-bold font-mono mt-1 ${s.color}`}>{s.value}</p>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by report no., client, site..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 bg-card" />

        </div>
        <div className="relative flex-1 min-w-[180px] max-w-[220px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Filter by Response ID"
            value={responseIdFilter}
            onChange={(e) => setResponseIdFilter(e.target.value)}
            className="pl-9 bg-card" />
        </div>
        <Select value={clientFilter} onValueChange={setClientFilter}>
          <SelectTrigger className="w-44 bg-card">
            <SelectValue placeholder="Client" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Clients</SelectItem>
            {clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.company_name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40 bg-card">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            {STATUSES.map((s) =>
            <SelectItem key={s} value={s}>{s === 'all' ? 'All Statuses' : s === 'open' ? 'Open Jobs' : s === 'completed' ? 'Completed' : s === 'l1Pending' ? 'L1 Pending' : s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>
            )}
          </SelectContent>
        </Select>
        <Select value={periodFilter} onValueChange={setPeriodFilter}>
          <SelectTrigger className="w-40 bg-card">
            <SelectValue placeholder="Period" />
          </SelectTrigger>
          <SelectContent>
            {PERIODS.map((p) => <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}
          </SelectContent>
        </Select>
        {periodFilter === 'custom' && (
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="bg-card w-36 date-picker"
              aria-label="Start date"
            />
            <span className="text-muted-foreground text-xs">to</span>
            <Input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="bg-card w-36 date-picker"
              aria-label="End date"
            />
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-xl overflow-x-auto">
        <table className="w-full text-sm min-w-[980px]">
          <thead className="border-b border-border bg-muted/30">
            <tr>
              {['Report No.', 'Response ID', 'Issue Pillar', 'Issue Type', 'DO No.', 'Work Order No.', 'Client', 'Site', 'Reported By', 'Status', 'Date'].map((h) =>
              <th key={h} className="text-left px-4 py-3 text-xs font-mono font-semibold text-muted-foreground uppercase tracking-wider">{h}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ?
            <tr><td colSpan={11} className="py-12 text-center text-muted-foreground text-sm">Loading reports…</td></tr> :
            filtered.length === 0 ?
            <tr><td colSpan={11} className="py-12 text-center text-muted-foreground text-sm">No reports found.</td></tr> :

            filtered.map((r) =>
            <tr key={r.id} className="hover:bg-muted/20 transition-colors cursor-pointer" onClick={() => navigate(`/reports/${r.id}`)}>
                <td className="px-4 py-3 font-mono text-primary text-xs">
                  <Link to={`/reports/${r.id}`} className="hover:underline">{r.running_number || '—'}</Link>
                </td>
                <td className="px-4 py-3 text-xs font-mono text-muted-foreground">{r.whatsapp_response_id || '—'}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  {(Array.isArray(r.l1_issue_pillar) ? r.l1_issue_pillar.filter(Boolean).join(', ') : '') || '—'}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{r.l1_issue_type || '—'}</td>
                <td className="px-4 py-3 text-xs font-mono text-muted-foreground">{r.status === 'resolved' ? 'N/A' : (r.do_number || '—')}</td>
                <td className="px-4 py-3 text-xs font-mono text-muted-foreground">{r.status === 'resolved' ? 'N/A' : (r.l2_work_order_number || '—')}</td>
                <td className="px-4 py-3 font-medium text-xs">{r.client_name || '—'}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{r.site_name || '—'}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{r.reported_by || '—'}</td>
                <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                <td className="px-4 py-3 text-xs font-mono text-muted-foreground">
                  {r.l1_submitted_at ? format(new Date(r.l1_submitted_at), 'dd/MM/yy') : '—'}
                </td>
                </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>);

}