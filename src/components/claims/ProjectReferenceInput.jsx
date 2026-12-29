import { useState, useEffect, useRef } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { Check, ChevronDown, Search, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

const parseValues = (text) =>
  Array.from(new Set(String(text || '').split(',').map((s) => s.trim()).filter(Boolean)));

/**
 * Free-text + dropdown project reference picker.
 * Users can type any reference (comma separated for several) or pick linked quotations.
 */
export default function ProjectReferenceInput({
  values = [],
  onChange,
  options = [],
  placeholder = 'Type or pick...',
  emptyText = 'No linked quotations',
  className,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [text, setText] = useState(values.join(', '));
  const editing = useRef(false);

  const joined = values.join(', ');

  useEffect(() => {
    if (!editing.current) setText(joined);
  }, [joined]);

  const commit = (raw) => {
    const next = parseValues(raw);
    setText(next.join(', '));
    if (next.join(', ') !== joined) onChange(next);
  };

  const q = query.trim().toLowerCase();
  const filtered = q
    ? options.filter((o) => `${o.label} ${o.sublabel || ''}`.toLowerCase().includes(q))
    : options;
  const typed = query.trim();
  const extraValues = values.filter((v) => !options.some((o) => o.value === v));
  const canAddCustom = typed && !options.some((o) => String(o.value).toLowerCase() === typed.toLowerCase()) && !values.includes(typed);

  const toggle = (v) => {
    const next = values.includes(v) ? values.filter((x) => x !== v) : [...values, v];
    onChange(next);
    setText(next.join(', '));
  };

  return (
    <div
      className={cn(
        'flex items-center gap-1 h-8 w-full rounded-md border border-input bg-background pl-2 pr-0.5',
        className
      )}>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={() => {
          editing.current = true;
        }}
        onBlur={() => {
          editing.current = false;
          commit(text);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit(text);
            e.currentTarget.blur();
          }
          if (e.key === 'Escape') e.currentTarget.blur();
        }}
        placeholder={placeholder}
        title={joined}
        className="flex-1 min-w-0 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
      />
      <Popover
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setQuery('');
        }}>
        <PopoverTrigger asChild>
          <button
            type="button"
            title="Pick linked quotations"
            className="shrink-0 p-1 text-muted-foreground hover:text-primary">
            <ChevronDown size={13} />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[300px] p-1.5 bg-popover border-border">
          <div className="relative mb-1.5">
            <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && canAddCustom) {
                  e.preventDefault();
                  const next = [...values, typed];
                  onChange(next);
                  setText(next.join(', '));
                  setQuery('');
                }
              }}
              placeholder="Type or search..."
              className="h-7 pl-6 text-xs bg-background"
            />
          </div>
          {canAddCustom && (
            <button
              type="button"
              onClick={() => {
                const next = [...values, typed];
                onChange(next);
                setText(next.join(', '));
                setQuery('');
              }}
              className="w-full flex items-center gap-2 text-left px-2 py-1.5 text-xs rounded hover:bg-accent text-primary">
              <Plus size={11} className="shrink-0" />
              <span className="truncate">Use “{typed}”</span>
            </button>
          )}
          <div className="max-h-60 overflow-y-auto">
            {extraValues.map((v) => (
              <button
                key={`custom-${v}`}
                type="button"
                onClick={() => toggle(v)}
                className="w-full flex items-center gap-2 text-left px-2 py-1.5 text-xs rounded hover:bg-accent">
                <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border bg-primary border-primary text-primary-foreground">
                  <Check size={10} />
                </span>
                <span className="truncate">{v}</span>
                <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">typed</span>
              </button>
            ))}
            {filtered.length === 0 && !canAddCustom && extraValues.length === 0 && (
              <p className="px-2 py-2 text-xs text-muted-foreground">{emptyText}</p>
            )}
            {filtered.map((o) => {
              const checked = values.includes(o.value);
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => toggle(o.value)}
                  className="w-full flex items-center gap-2 text-left px-2 py-1.5 text-xs rounded hover:bg-accent">
                  <span
                    className={cn(
                      'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border',
                      checked ? 'bg-primary border-primary text-primary-foreground' : 'border-border'
                    )}>
                    {checked && <Check size={10} />}
                  </span>
                  <span className="truncate">
                    {o.label}
                    {o.sublabel ? <span className="text-muted-foreground"> · {o.sublabel}</span> : null}
                  </span>
                </button>
              );
            })}
          </div>
          {values.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onChange([]);
                setText('');
              }}
              className="mt-1.5 w-full text-left px-2 py-1.5 text-xs rounded hover:bg-accent text-muted-foreground">
              Clear all
            </button>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}