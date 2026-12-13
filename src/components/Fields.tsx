import { createContext, useContext, useLayoutEffect, useMemo, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import { Select } from "antd";
import { ItemIcon, PokemonIcon } from "./Artwork";
import { read, write } from "../save/save";
import type { Layout } from "../save/save";
import type { Sample } from "../save/types";
import { genderVariants, pokemon, pokemonById, pokedex, withGender } from "../data/pokemon";

export interface EditProps {
  sample: Sample;
  onUpdate: (values: Partial<Sample>) => void;
}

interface FieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
}

export const InvalidFields = createContext<Dispatch<SetStateAction<number>> | null>(null);

export function Numeric({
  label,
  value,
  onChange,
  min = 0,
  max,
  onInvalid,
}: FieldProps & {
  min?: number;
  max: number;
  onInvalid?: (invalid: boolean) => void;
}) {
  const [text, setText] = useState<string>();
  const invalid = text !== undefined && (!/^\d+$/.test(text) || +text < min || +text > max);
  const setCount = useContext(InvalidFields);
  useLayoutEffect(() => {
    onInvalid?.(invalid);
    if (!invalid || !setCount) return;
    setCount((count) => count + 1);
    return () => setCount((count) => count - 1);
  }, [invalid, onInvalid, setCount]);
  return (
    <label className="se-control">
      {label}
      <span
        className="se-input"
        data-invalid={invalid}
      >
        <input
          aria-label={label}
          aria-invalid={invalid}
          inputMode="numeric"
          value={text ?? value}
          onChange={(event) => {
            const next = event.target.value;
            setText(next);
            if (/^\d+$/.test(next) && +next >= min && +next <= max) onChange(+next);
          }}
          onBlur={() => {
            if (!invalid) setText(undefined);
          }}
        />
      </span>
      {invalid && (
        <small
          role="alert"
          className="se-error"
        >
          请输入 {min}–{max} 的整数
        </small>
      )}
    </label>
  );
}

export function SpeciesChoice({
  label,
  layout,
  value,
  onChange,
  empty,
  genderLabel,
}: FieldProps & { layout: Layout; empty?: string; genderLabel?: string }) {
  const { names, forms } = useMemo(() => pokedex(layout), [layout]);
  const dex = pokemonById[value % 600]?.dex ?? 0;
  const variants = forms[dex];
  const genders = genderVariants(value);
  const speciesId = (number: number) => (number === dex ? value : withGender(forms[number][0].id, value));
  const icon = (id: number) => {
    const entry = pokemon(layout, id);
    return entry && <PokemonIcon sprite={entry.sprite} />;
  };
  return (
    <>
      <Choice
        label={label}
        options={names}
        value={dex}
        empty={empty}
        renderIcon={(number) => icon(speciesId(number))}
        onChange={(number) => {
          if (number !== dex || (!number && value && empty)) onChange(number ? speciesId(number) : 0);
        }}
      />
      {genderLabel && !!dex && (
        <div className="se-control">
          {genderLabel}
          <Select
            aria-label={genderLabel}
            value={value}
            disabled={genders.length < 2}
            options={(genders.length ? genders : [value]).map((id) => ({
              value: id,
              label: pokemon(layout, id)?.gender,
            }))}
            onChange={onChange}
          />
        </div>
      )}
      {variants?.length > 1 && (
        <div className="se-control">
          形态
          <Select
            aria-label={label + "形态"}
            value={value % 600}
            prefix={icon(value)}
            options={variants.map((form) => ({ label: form.name, value: form.id }))}
            optionRender={({ data }) => (
              <span className="se-choice">
                {icon(withGender(data.value, value))}
                {data.label}
              </span>
            )}
            onChange={(id) => onChange(withGender(id, value))}
          />
        </div>
      )}
    </>
  );
}

export function Choice({
  label,
  value,
  options,
  onChange,
  empty,
  renderIcon,
}: FieldProps & { options: string[]; empty?: string; renderIcon?: (id: number) => ReactNode }) {
  const choices = useMemo(() => {
    const list = options.flatMap((name, id) => (name ? [{ label: name, value: id }] : []));
    if (empty) list.unshift({ label: empty, value: 0 });
    return list;
  }, [options, empty]);
  const searchable = choices.length > 20;
  return (
    <div className={renderIcon ? "se-control se-with-icon" : "se-control"}>
      {label}
      <Select
        aria-label={label}
        value={value}
        options={choices}
        onChange={onChange}
        virtual={searchable}
        prefix={value > 0 ? renderIcon?.(value) : undefined}
        labelRender={({ label }) => label ?? (value ? `编号 ${value}` : "无")}
        showSearch={
          searchable && {
            filterOption: (input, option) => {
              const query = input.trim().replace(/^#?0*(?=\d)/, "");
              return !!option && (option.label.includes(query) || String(option.value).includes(query));
            },
          }
        }
        notFoundContent="没有符合条件的选项"
        styles={searchable ? { popup: { root: { minWidth: "min(300px, 92vw)" } } } : undefined}
        optionRender={({ data }) => (
          <span className="se-choice">
            {data.value > 0 && renderIcon?.(data.value)}
            {searchable && data.value > 0 && <small>#{data.value}</small>}
            {data.label}
          </span>
        )}
      />
    </div>
  );
}

export function Toggle({ label, value, onChange, icon }: FieldProps & { icon?: ReactNode }) {
  return (
    <label className="se-check">
      <input
        type="checkbox"
        checked={!!value}
        onChange={(event) => onChange(Number(event.target.checked))}
      />
      {icon}
      {label}
    </label>
  );
}

const itemIcon = (id: number) => <ItemIcon id={id} />;

export function fields(data: Uint8Array, change: (data: Uint8Array) => void) {
  function field(label: string, bit: number, width: number) {
    return {
      label,
      value: read(data, bit, width),
      onChange: (value: number) => {
        const next = data.slice();
        write(next, bit, width, value);
        change(next);
      },
    };
  }
  return {
    species: (label: string, bit: number, width: number, layout: Layout, empty?: string, genderLabel?: string) => (
      <SpeciesChoice
        {...field(label, bit, width)}
        layout={layout}
        empty={empty}
        genderLabel={genderLabel}
      />
    ),
    number: (label: string, bit: number, width: number, max = 2 ** width - 1, min = 0) => (
      <Numeric
        key={bit}
        {...field(label, bit, width)}
        max={max}
        min={min}
      />
    ),
    choice: (label: string, bit: number, width: number, options: string[], kind?: "item") => (
      <Choice
        {...field(label, bit, width)}
        options={options}
        renderIcon={kind === "item" ? itemIcon : undefined}
      />
    ),
    toggle: (label: string, bit: number) => (
      <Toggle
        key={bit}
        {...field(label, bit, 1)}
      />
    ),
  };
}

export function itemParameter(id: number) {
  if (id >= 1 && id <= 10) return "数量";
  if (id >= 364 && id < 400) return "宝箱内容";
  if (id === 183) return "金额编号";
  if (id === 187) return "原学习器";
}

export function Item({
  data,
  change,
  options,
  bit,
  width,
  kind,
  quantity,
  holders,
}: {
  data: Uint8Array;
  change: (data: Uint8Array) => void;
  options: string[];
  bit: number;
  width: number;
  kind: "bag" | "simple" | "quick" | "swap";
  quantity?: number;
  holders: string[];
}) {
  const full = kind === "bag" || kind === "quick";
  const idBit = kind === "quick" ? bit + 32 : kind === "bag" ? bit + 8 + width : bit;
  const amount = quantity ?? (kind === "quick" ? bit + 16 : kind === "bag" ? bit + 8 : bit + width);
  const id = full && !read(data, bit, 1) ? 0 : read(data, idBit, width);
  const { number, toggle, choice } = fields(data, change);
  const parameter = itemParameter(id);
  const holder = kind === "quick" ? bit + 8 : bit + 8 + 2 * width;
  return (
    <>
      <div className="se-grid">
        <Choice
          label="道具"
          renderIcon={itemIcon}
          options={options}
          value={id}
          onChange={(value) => {
            const next = data.slice();
            write(next, idBit, width, value);
            if (full) {
              write(next, bit, 1, +!!value);
              if (!value) {
                write(next, bit, 5, 0);
                write(next, holder, 3, 0);
              }
            }
            const nextParameter = itemParameter(value);
            if (kind !== "swap" && (!value || !id || parameter !== nextParameter))
              write(next, amount, width, nextParameter === "数量" ? 1 : 0);
            change(next);
          }}
        />
        {!!id && kind !== "swap" && (
          <>
            {parameter === "宝箱内容" && choice(parameter, amount, width, options, "item")}
            {parameter === "原学习器" && (
              <Choice
                label={parameter}
                options={options.slice(0, 293).map((name, index) => (index >= 188 ? name : ""))}
                value={read(data, amount, width) + 188}
                renderIcon={itemIcon}
                onChange={(value) => {
                  const next = data.slice();
                  write(next, amount, width, value - 188);
                  change(next);
                }}
              />
            )}
            {parameter === "金额编号" && number(parameter, amount, width)}
            {parameter === "数量" && number(parameter, amount, width, undefined, 1)}
            {!parameter && (
              <label className="se-control">
                数量
                <span className="se-input">
                  <input
                    disabled
                    aria-label="数量"
                    value="1（不可堆叠）"
                  />
                </span>
              </label>
            )}
          </>
        )}
        {!!id &&
          full &&
          choice("持有者", holder, 3, ["无人持有", ...holders.map((name, i) => (name ? `#${i + 1} ${name}` : ""))])}
      </div>
      {id !== 0 && full && (
        <div className="se-flags">
          {["商店道具", "未付款", "黏着", "已设定"].map((label, i) => toggle(label, bit + i + 1))}
        </div>
      )}
    </>
  );
}
