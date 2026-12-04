import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import './select.css';
function getPlacement(rect, count) {
  const gap = 7,
    edge = 12;
  const below = window.innerHeight - rect.bottom - gap - edge;
  const above = rect.top - gap - edge;
  const flip = below < Math.min(220, count * 48 + 12) && above > below;
  const width = Math.min(Math.max(rect.width, 240), window.innerWidth - edge * 2);
  return {
    left: Math.max(edge, Math.min(rect.left, window.innerWidth - width - edge)),
    width,
    maxHeight: Math.max(80, Math.min(300, flip ? above : below)),
    ...(flip ? { bottom: window.innerHeight - rect.top + gap } : { top: rect.bottom + gap }),
  };
}
export function Select({
  label,
  value,
  options,
  onChange,
  icon: Icon,
  className = '',
  disabled = false,
  indicator = 'check',
}) {
  const id = useId();
  const trigger = useRef(null),
    menu = useRef(null),
    typed = useRef({ text: '', at: 0 });
  const [open, setOpen] = useState(false),
    [active, setActive] = useState(0),
    [placement, setPlacement] = useState({}),
    [portalHost, setPortalHost] = useState(null);
  const selected = options.find((option) => option.value === value) || options[0];
  function openMenu(
    index = Math.max(
      0,
      options.findIndex((option) => option.value === value),
    ),
  ) {
    if (disabled || !options.length) return;
    setPortalHost(trigger.current.closest('dialog') || document.body);
    setPlacement(getPlacement(trigger.current.getBoundingClientRect(), options.length));
    setActive(index);
    setOpen(true);
  }
  useEffect(() => {
    if (!open) return;
    const outside = (event) => {
      if (!trigger.current?.contains(event.target) && !menu.current?.contains(event.target))
        setOpen(false);
    };
    const dismiss = (event) => {
      if (event.target instanceof Node && menu.current?.contains(event.target)) return;
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect || rect.bottom < 0 || rect.top > window.innerHeight) setOpen(false);
      else setPlacement(getPlacement(rect, options.length));
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('resize', dismiss);
    window.addEventListener('scroll', dismiss, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('resize', dismiss);
      window.removeEventListener('scroll', dismiss, true);
    };
  }, [open, options.length]);
  useEffect(() => {
    if (!open || !menu.current) return;
    const option = document.getElementById(`${id}-${active}`);
    if (!option) return;
    const list = menu.current;
    if (option.offsetTop < list.scrollTop) list.scrollTop = option.offsetTop;
    else if (option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
  }, [open, active, id]);
  function choose(index) {
    if (disabled || !options[index] || options[index].disabled) return;
    onChange(options[index].value);
    setOpen(false);
    trigger.current?.focus();
  }
  function keyDown(event) {
    const key = event.key;
    if (key === 'Tab') {
      setOpen(false);
      return;
    }
    if (key === 'Escape') {
      if (open) {
        event.preventDefault();
        setOpen(false);
      }
      return;
    }
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (open) choose(active);
      else openMenu();
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
      event.preventDefault();
      const index =
        key === 'Home'
          ? 0
          : key === 'End'
            ? options.length - 1
            : open
              ? (active + (key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
              : Math.max(
                  0,
                  options.findIndex((option) => option.value === value),
                );
      if (open) setActive(index);
      else openMenu(index);
      return;
    }
    if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      typed.current = {
        text: (now - typed.current.at < 700 ? typed.current.text : '') + key.toLowerCase(),
        at: now,
      };
      const index = options.findIndex((option) =>
        option.label.toLowerCase().startsWith(typed.current.text),
      );
      if (index >= 0) {
        event.preventDefault();
        if (open) setActive(index);
        else openMenu(index);
      }
    }
  }
  return (
    <>
      <button
        ref={trigger}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        className={`nexa-select ${className}`}
        data-open={open}
        disabled={disabled || !options.length}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={keyDown}
      >
        {Icon && <Icon size={15} aria-hidden="true" />}
        <span>{selected?.label || 'Select an option'}</span>
        <ChevronDown size={16} aria-hidden="true" className="nexa-select-chevron" />
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            id={id}
            role="listbox"
            aria-label={label}
            className="nexa-select-menu"
            style={placement}
            onMouseDown={(event) => event.preventDefault()}
          >
            {options.map((option, index) => (
              <div
                id={`${id}-${index}`}
                role="option"
                aria-selected={option.value === value}
                aria-disabled={option.disabled || undefined}
                key={option.value}
                className={`nexa-select-option${index === active ? ' is-focused' : ''}`}
                onPointerMove={() => setActive(index)}
                onClick={() => choose(index)}
              >
                {indicator === 'radio' && (
                  <span
                    aria-hidden="true"
                    className="nexa-select-radio"
                    data-selected={option.value === value}
                  />
                )}
                <span className="nexa-select-option-text">
                  <span>{option.label}</span>
                  {option.description && <small>{option.description}</small>}
                </span>
                {indicator !== 'radio' && option.value === value && (
                  <Check size={16} aria-hidden="true" />
                )}
              </div>
            ))}
          </div>,
          portalHost || document.body,
        )}
    </>
  );
}
