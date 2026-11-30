'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, CornerDownLeft } from 'lucide-react';
import { Popover } from './Popover';

export interface SelectOption {
  value: string;
  label: string;
  /** Nesting level for tree-shaped options (folders). */
  depth?: number;
  /** Small secondary text shown after the label. */
  hint?: string;
  icon?: React.ReactNode;
}

interface SelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder: string;
  disabled?: boolean;
  required?: boolean;
  /** Title of the mobile sheet / accessible name of the list. */
  label: string;
}

/**
 * Accessible custom select (WAI-ARIA combobox + listbox).
 * Keyboard: ↑/↓ move, Home/End, Enter/Space select, Esc/Tab close, type to jump.
 * A hidden input keeps native `required` form validation working.
 */
export function Select({ id, value, onChange, options, placeholder, disabled, required, label }: SelectProps) {
  const autoId = useId();
  const baseId = id ?? `select-${autoId}`;
  const listId = `${baseId}-list`;
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const typed = useRef({ text: '', at: 0 });

  const selectedIndex = useMemo(() => options.findIndex((o) => o.value === value), [options, value]);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

  const openList = () => {
    if (disabled) return;
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  };

  const choose = (i: number) => {
    const o = options[i];
    if (!o) return;
    onChange(o.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  // Keep the active option in view.
  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActive((a) => Math.min(options.length - 1, a + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActive((a) => Math.max(0, a - 1));
        break;
      case 'Home':
        e.preventDefault();
        setActive(0);
        break;
      case 'End':
        e.preventDefault();
        setActive(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        choose(active);
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        if (e.key.length === 1) {
          const now = Date.now();
          typed.current.text = now - typed.current.at > 700 ? e.key : typed.current.text + e.key;
          typed.current.at = now;
          const i = options.findIndex((o) => o.label.trim().startsWith(typed.current.text));
          if (i >= 0) setActive(i);
        }
    }
  };

  return (
    <div className="select-wrap">
      <button
        ref={triggerRef}
        id={baseId}
        type="button"
        className={`select-trigger${open ? ' open' : ''}`}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        aria-label={selected ? undefined : label}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
      >
        <span className={`select-value${selected ? '' : ' placeholder'}`}>
          {selected?.icon}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <ChevronDown size={18} className="select-chevron" aria-hidden="true" />
      </button>
      {required && (
        <input
          className="select-native-proxy"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          onFocus={() => triggerRef.current?.focus()}
        />
      )}

      <Popover anchorRef={triggerRef} open={open} onClose={() => setOpen(false)} label={label} sheetTitle={label} minWidth={240}>
        <ul ref={listRef} id={listId} role="listbox" aria-label={label} className="listbox" tabIndex={-1} onKeyDown={onKeyDown}>
          {options.map((o, i) => {
            const isSelected = o.value === value;
            const isActive = i === active;
            return (
              <li
                key={o.value || `opt-${i}`}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={isSelected}
                className={`option${isActive ? ' active' : ''}${isSelected ? ' selected' : ''}`}
                style={{ paddingInlineStart: 12 + (o.depth ?? 0) * 18 }}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
              >
                {(o.depth ?? 0) > 0 && <CornerDownLeft size={13} className="option-branch" aria-hidden="true" />}
                {o.icon}
                <span className="option-label">
                  <span>{o.label}</span>
                  {o.hint && <span className="option-hint">{o.hint}</span>}
                </span>
                {isSelected && <Check size={16} className="option-check" aria-hidden="true" />}
              </li>
            );
          })}
          {options.length === 0 && <li className="option empty">لا توجد خيارات</li>}
        </ul>
      </Popover>
    </div>
  );
}
