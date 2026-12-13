import { useState } from "react";
import { labels, problem } from "../../save/names";
import { defaultNames } from "../../save/save";
import type { NameKey, Names, Sample } from "../../save/types";
import { Modal } from "./Modal";

interface ConvertProps {
  sample: Sample;
  onClose: () => void;
  onApply: (values: Partial<Names>) => void;
}

export function ConvertModal({ sample, onApply, onClose }: ConvertProps) {
  const { names } = sample;
  const defaults = defaultNames(sample);
  const keys = Object.keys(defaults.chinese) as NameKey[];
  const [target, setTarget] = useState<keyof typeof defaults>(
    keys.some((key) => names[key] === defaults.japanese[key]) ? "chinese" : "japanese",
  );
  const [chosen, setChosen] = useState<Partial<Record<(typeof keys)[number], boolean>>>({});
  const source = target === "chinese" ? "japanese" : "chinese";
  const candidates = keys
    .filter((key) => names[key] !== defaults[target][key] && !problem(defaults[target][key]!))
    .map((key) => {
      const custom = names[key] !== defaults[source][key];
      return { key, custom, checked: chosen[key] ?? !custom };
    });
  const selected = candidates.filter((item) => item.checked);

  function convert() {
    const values: Partial<Names> = {};
    for (const { key } of selected) values[key] = defaults[target][key];
    onApply(values);
  }

  return (
    <Modal
      title="批量转换默认名"
      action="转换选中的名字"
      disabled={!selected.length}
      onClose={onClose}
      onConfirm={convert}
    >
      <div className="se-tabs">
        <button
          className="se-button"
          aria-pressed={target === "chinese"}
          onClick={() => {
            setTarget("chinese");
            setChosen({});
          }}
        >
          转为中文默认名
        </button>
        <button
          className="se-button"
          aria-pressed={target === "japanese"}
          onClick={() => {
            setTarget("japanese");
            setChosen({});
          }}
        >
          转为日文默认名
        </button>
      </div>
      {!candidates.length && <p>当前所有名字均已是目标默认名</p>}
      {candidates.map(({ key, custom, checked }) => (
        <label
          className="se-change se-check"
          key={key}
        >
          <input
            type="checkbox"
            checked={checked}
            onChange={(event) => setChosen({ ...chosen, [key]: event.target.checked })}
          />
          <span>
            {labels[key]}
            {custom && <small className="se-custom">自定义</small>}
          </span>
          <span className="se-current">{names[key]}</span>→<strong>{defaults[target][key]}</strong>
        </label>
      ))}
    </Modal>
  );
}
