"use client";

interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description: string;
}

export function Switch({ checked, onChange, label, description }: Props) {
  return (
    <div className="setting-row">
      <div>
        {label}
        <small>{description}</small>
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} className="switch" onClick={() => onChange(!checked)}>
        <span />
      </button>
    </div>
  );
}
