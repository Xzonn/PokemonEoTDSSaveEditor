import { useState } from "react";
import { fullWidth, problem } from "../save/names";

interface InputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
}

export function NameInput({ label, value, onChange, onFocus }: InputProps) {
  const [composing, setComposing] = useState<string | null>(null);
  const text = composing ?? value;
  const error = composing === null ? problem(value) : "";

  return (
    <div className="se-field">
      <div
        className="se-input"
        data-invalid={!!error}
      >
        <input
          aria-label={label}
          value={text}
          aria-invalid={!!error}
          autoComplete="off"
          onFocus={onFocus}
          onChange={(event) => {
            if (composing !== null) setComposing(event.target.value);
            else onChange(event.target.value);
          }}
          onCompositionStart={(event) => setComposing(event.currentTarget.value)}
          onCompositionEnd={(event) => {
            setComposing(null);
            onChange(event.currentTarget.value);
          }}
          onBlur={(event) => {
            setComposing(null);
            onChange(fullWidth(event.currentTarget.value));
          }}
        />
        <span className="se-count">{[...text].length}/5</span>
      </div>
      {error && <div className="se-error">{error}</div>}
    </div>
  );
}
