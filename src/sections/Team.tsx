import { Fragment } from "react";
import { Select, Tooltip } from "antd";
import { ArrowRightLeft, ChevronDown, ChevronRight } from "lucide-react";
import { displayName, labels, originalFor, problem, roles } from "../save/names";
import { defaultNames, originalSpecies } from "../save/save";
import type { NameKey, Names, NumberEntries, Role, Sample } from "../save/types";
import { NameInput } from "../components/NameInput";
import { Portrait } from "../components/Artwork";
import { fields } from "../components/Fields";

interface TeamProps {
  sample: Sample;
  speaker: Role;
  expanded: boolean;
  entries: NumberEntries;
  onEntry: (label: string, entry: NumberEntries[string]) => void;
  sync: Record<Role, boolean>;
  onActivate: (key: Exclude<NameKey, "team">) => void;
  onEdit: (values: Partial<Names>) => void;
  onUpdate: (values: Partial<Sample>) => void;
  onMember: (index: number) => void;
  onOpen: () => void;
  onExpand: () => void;
  onSync: (role: Role, checked: boolean) => void;
}

interface NumberInputProps extends Pick<TeamProps, "entries" | "onEntry"> {
  label: string;
  value: string;
  min: number;
  max: number;
  prefix?: string;
  onChange: (value: number) => void;
}

function NumberInput({ label, value, min, max, prefix, entries, onEntry, onChange }: NumberInputProps) {
  const entry = entries[label];
  const invalid = entry?.invalid ?? false;

  return (
    <>
      <label
        className="se-input"
        data-invalid={invalid}
      >
        {prefix && <span>{prefix}</span>}
        <input
          inputMode="numeric"
          aria-label={label}
          aria-invalid={invalid}
          value={entry?.text ?? value}
          onChange={(event) => {
            const text = event.currentTarget.value;
            const number = Number(text);
            const valid = /^\d+$/.test(text) && number >= min && number <= max;
            onEntry(label, { text, invalid: !valid });
            if (valid) onChange(number);
          }}
          onBlur={() => {
            if (!invalid) onEntry(label, null);
          }}
        />
      </label>
      {invalid && (
        <div
          className="se-error"
          role="alert"
        >
          {label}须为 {min}–{max} 的整数
        </div>
      )}
    </>
  );
}

const timeParts = [
  { label: "小时", max: 999 },
  { label: "分钟", max: 59 },
  { label: "秒", max: 59 },
];

export function Team({
  sample,
  speaker,
  expanded,
  sync,
  entries,
  onEntry,
  onActivate,
  onEdit,
  onUpdate,
  onOpen,
  onExpand,
  onSync,
  onMember,
}: TeamProps) {
  const { names } = sample;
  const { species } = fields(sample.data, (data) => onUpdate({ data }));
  const rank = sample.ranks.filter((item) => item.points <= sample.points).at(-1)!;
  const time = sample.time.split(":");
  const defaults = defaultNames(sample);

  function shortcuts(key: NameKey) {
    const chinese = defaults.chinese[key];
    const japanese = defaults.japanese[key];
    if (!chinese || !japanese) return null;
    function restore(value: string) {
      if (key !== "team") onActivate(key);
      onEdit({ [key]: value });
    }
    return (
      <div className="se-defaults">
        <button
          className="se-button"
          disabled={!!problem(chinese)}
          onClick={() => restore(chinese)}
        >
          中文默认
        </button>
        <button
          className="se-button"
          disabled={!!problem(japanese)}
          onClick={() => restore(japanese)}
        >
          日文默认
        </button>
      </div>
    );
  }

  function field(key: NameKey) {
    return (
      <NameInput
        label={labels[key]}
        value={names[key]!}
        onFocus={() => {
          if (key !== "team") onActivate(key);
        }}
        onChange={(value) => onEdit({ [key]: value })}
      />
    );
  }

  return (
    <section className="se-panel se-editor">
      <div className="se-heading">
        <h2>名字编辑</h2>
        <button
          className="se-button se-batch"
          onClick={onOpen}
        >
          <ArrowRightLeft />
          批量转换默认名
        </button>
      </div>
      <div className="se-team">
        <div className="se-caption">
          <h3>队伍名</h3>
          {shortcuts("team")}
        </div>
        {field("team")}
      </div>
      {roles.map((role, index) => {
        const member = sample.roster[index];
        return (
          <div
            key={role}
            className="se-member"
            data-speaking={role === speaker}
          >
            <button
              className="se-button se-avatar"
              aria-label={`预览${labels[role]}对话`}
              aria-pressed={role === speaker}
              onClick={() => onActivate(role)}
            >
              <Portrait id={member.portrait} />
            </button>
            <div className="se-info">
              <div className="se-caption">
                <h3>{member.species}</h3>
                <span className={`se-role se-${role}`}>{labels[role]}</span>
                <Tooltip title={`编辑${labels[role]}的等级和招式`}>
                  <button
                    className="se-button se-level"
                    aria-label={`编辑${labels[role]}等级和招式`}
                    onClick={() => onMember(member.index)}
                  >
                    Lv. {member.level}
                    <ChevronRight />
                  </button>
                </Tooltip>
                {shortcuts(role)}
              </div>
              {field(role)}
            </div>
          </div>
        );
      })}
      {sample.edition === "eos" && (
        <div className="se-history">
          <button
            className="se-button se-disclosure"
            aria-expanded={expanded}
            onClick={onExpand}
          >
            首次起名记录
            {!expanded && (
              <span>
                {displayName(names.heroOriginal!, false)} · {displayName(names.partnerOriginal!, false)}
              </span>
            )}
            <ChevronDown />
          </button>
          {expanded && (
            <div className="se-originals">
              {roles.map((role) => {
                const key = originalFor[role];
                return (
                  <div key={key}>
                    <div className="se-caption">
                      <h3>{labels[key]}</h3>
                      {shortcuts(key)}
                    </div>
                    {field(key)}
                    {species(
                      labels[role] + "首次种族",
                      originalSpecies[role],
                      16,
                      sample.layout,
                      undefined,
                      labels[role] + "首次性别",
                    )}
                    <label className="se-check">
                      <input
                        type="checkbox"
                        checked={sync[role]}
                        onChange={(event) => onSync(role, event.target.checked)}
                      />
                      与当前昵称保持同步
                    </label>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {!!Object.keys(sample.friends).length && (
        <details className="se-history">
          <summary className="se-button se-disclosure">
            Wi-Fi 好友备注<span>{Object.keys(sample.friends).length} 名</span>
            <ChevronDown />
          </summary>
          <div className="se-originals">
            {Object.entries(sample.friends).map(([slot, name]) => (
              <div key={slot}>
                <h3>好友 {+slot + 1}</h3>
                <NameInput
                  label={`好友 ${+slot + 1}`}
                  value={name}
                  onChange={(name) => onUpdate({ friends: { ...sample.friends, [slot]: name } })}
                />
                <small>日版原版显示 {displayName(name, true)}</small>
              </div>
            ))}
          </div>
        </details>
      )}
      <section className="se-basics">
        <h2>基础信息</h2>
        <div className="se-basic-fields">
          <div>
            <h3>游戏时间</h3>
            <div
              className="se-field se-time"
              role="group"
              aria-label="游戏时间"
            >
              {timeParts.map(({ label, max }, index) => (
                <Fragment key={label}>
                  {index > 0 && <span aria-hidden="true">:</span>}
                  <NumberInput
                    label={label}
                    value={time[index]}
                    min={0}
                    max={max}
                    entries={entries}
                    onEntry={onEntry}
                    onChange={(value) => {
                      const next = [...time];
                      next[index] = String(value).padStart(2, "0");
                      onUpdate({ time: next.join(":") });
                    }}
                  />
                </Fragment>
              ))}
            </div>
          </div>
          <div>
            <h3>探险队等级</h3>
            <div className="se-field">
              <Select
                aria-label="探险队等级"
                value={rank.points}
                options={sample.ranks.map(({ name, points }) => ({ label: name, value: points }))}
                onChange={(points) => {
                  onEntry("探险队积分", null);
                  onUpdate({ points });
                }}
              />
            </div>
          </div>
          <div>
            <h3>探险队积分</h3>
            <div className="se-field">
              <NumberInput
                label="探险队积分"
                value={String(sample.points)}
                min={0}
                max={99999999}
                entries={entries}
                onEntry={onEntry}
                onChange={(points) => onUpdate({ points })}
              />
            </div>
          </div>
        </div>
      </section>
    </section>
  );
}
