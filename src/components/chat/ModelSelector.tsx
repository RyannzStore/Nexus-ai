"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { MODEL_IDS, MODEL_PRESETS, type ModelKey } from "@/lib/ai/catalog";

export const dropStyle = (key: ModelKey) =>
  ({ "--c1": MODEL_PRESETS[key].colors[0], "--c2": MODEL_PRESETS[key].colors[1] }) as CSSProperties;

export function ModelSelector({ value, onChange }: { value: ModelKey; onChange: (model: ModelKey) => void }) {
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState<ModelKey>(value);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  useEffect(() => {
    if (open) root.current?.querySelector<HTMLElement>(`[data-model="${focus}"]`)?.focus();
  }, [open, focus]);

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  function keys(event: KeyboardEvent) {
    if (!open) return;
    if (event.key === "Escape") close();
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setFocus(MODEL_IDS[(MODEL_IDS.indexOf(focus) + step + MODEL_IDS.length) % MODEL_IDS.length]!);
    } else if (event.key === "Tab") setOpen(false);
  }

  return (
    <div className="selector" ref={root} onKeyDown={keys}>
      <button
        ref={trigger}
        type="button"
        className="selector-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setFocus(value);
          setOpen((o) => !o);
        }}
      >
        <span className="drop" style={dropStyle(value)} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={value} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.16 }}>
            {MODEL_PRESETS[value].name.replace("Nexus ", "")}
          </motion.span>
        </AnimatePresence>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="flex">
          <ChevronDown size={16} />
        </motion.span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="glass selector-menu"
            role="listbox"
            aria-label="Pilih model"
            initial={{ opacity: 0, scale: 0.94, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
          >
            {MODEL_IDS.map((key) => (
              <button
                key={key}
                type="button"
                role="option"
                data-model={key}
                aria-selected={key === value}
                className="selector-option"
                onPointerEnter={() => setFocus(key)}
                onClick={() => {
                  onChange(key);
                  close();
                }}
              >
                {focus === key && <motion.span layoutId="model-glow" className="selector-glow" />}
                <span className="drop mt-0.5" style={dropStyle(key)} />
                <span className="flex-1">
                  <strong className="text-sm">{MODEL_PRESETS[key].name}</strong>
                  <small>{MODEL_PRESETS[key].description}</small>
                </span>
                <Check size={16} className={key === value ? "" : "invisible"} />
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
