import { useContext, useLayoutEffect, useRef, useState } from "react";
import { Collapse, Select } from "antd";
import { Copy, Download, Import, Search } from "lucide-react";
import { Portrait } from "../components/Artwork";
import { Choice, fields, InvalidFields, Item, Numeric, SpeciesChoice } from "../components/Fields";
import type { EditProps } from "../components/Fields";
import { downloadFile } from "../components/Header";
import { NameInput } from "../components/NameInput";
import { Modal } from "../components/modals/Modal";
import { pokemon } from "../data/pokemon";
import { decodeName, displayName, encodeName, fullWidth, labels, problem, roles } from "../save/names";
import { partyNames, putRecord, read, readRoster, recordBits, storeNickname, syncMember, write } from "../save/save";
import type { Member, Names, Sample } from "../save/types";

interface MembersProps extends EditProps {
  selected: number;
  quick: boolean;
  onSelect: (index: number) => void;
  onEdit: (names: Partial<Names>, changes?: Partial<Sample>) => void;
}

interface RecordSlot {
  bit: number;
  index: number;
  id: number;
  name: string;
  level: number;
  info: string;
  member?: Member;
}

interface DetailProps {
  sample: Sample;
  data: Uint8Array;
  row: RecordSlot;
  quick: boolean;
  stored: boolean;
  holders: string[];
  change: (data: Uint8Array) => void;
}

function Details({ sample, data, row, quick, stored, holders, change }: DetailProps) {
  const { layout } = sample;
  const { text } = layout;
  const sky = sample.edition === "eos";
  const active = !stored && !quick;
  const info = pokemon(layout, row.id);
  const [draft, setDraft] = useState<string>();
  const nickname = draft ?? row.name;
  const invalid = !!problem(nickname) && !quick;
  const setCount = useContext(InvalidFields);
  useLayoutEffect(() => {
    if (!invalid || !setCount) return;
    setCount((count) => count + 1);
    return () => setCount((count) => count - 1);
  }, [invalid, setCount]);
  const bit = row.bit;
  const base = bit + layout.level - 1;
  const extra = sky ? 2 : 0;
  const { number, choice, toggle, species } = fields(data, change);
  const speciesBit = quick ? bit + 96 : stored ? base + 8 : bit + 70;
  const hp = quick ? bit + 208 : stored ? base + 59 : bit + 91;
  const attack = quick ? bit + 256 : stored ? base + 69 : bit + 101;
  const belly = bit + (quick ? (sky ? 0x169 : 0x168) * 8 : 312 + extra);
  const tactics = stored ? base + 194 : bit + 445 + extra;
  const moves = text.moves.map((name, i) =>
    i === 0 ? "空位" : (i < 355 && i !== 352) || i === 360 || i === 394 || i >= 430 ? name : "",
  );
  function bellyField(label: string, start: number) {
    const value = read(data, start, 16) + Number(read(data, start + 16, 16) > 0);
    return (
      <Numeric
        label={label}
        value={value}
        max={32767}
        onChange={(amount) => {
          const next = data.slice();
          write(next, start, 32, amount);
          change(next);
        }}
      />
    );
  }
  function chooseSpecies(id: number) {
    const next = data.slice();
    write(next, speciesBit, quick ? 16 : 11, id);
    if (quick && read(data, bit + 80, 16) === row.id) write(next, bit + 80, 16, id);
    change(next);
  }
  function rename(name: string) {
    const error = problem(name);
    const formatted = fullWidth(name);
    setDraft(error || name !== formatted ? name : undefined);
    if (error || formatted === row.name) return;
    const next = data.slice();
    if (row.member) storeNickname(next, layout, row.member, formatted);
    else encodeName(formatted).forEach((byte, i) => write(next, bit + layout.activeSize - 80 + i * 8, 8, byte));
    change(next);
  }
  return (
    <>
      {quick ? (
        <h2>{row.name}</h2>
      ) : (
        <>
          <div className="se-caption">
            <h2>昵称</h2>
            {info && (
              <div className="se-defaults">
                <button
                  className="se-button"
                  disabled={!!problem(info.species)}
                  onClick={() => rename(info.species)}
                >
                  中文默认
                </button>
                <button
                  className="se-button"
                  disabled={!!problem(info.japanese)}
                  onClick={() => rename(info.japanese)}
                >
                  日文默认
                </button>
              </div>
            )}
          </div>
          <NameInput
            label="成员昵称"
            value={nickname}
            onChange={rename}
          />
          <small>日版原版显示 {displayName(nickname, true)}</small>
        </>
      )}
      <div className="se-grid">
        <SpeciesChoice
          label="种族"
          genderLabel="性别"
          value={row.id}
          layout={layout}
          onChange={chooseSpecies}
        />
        {quick && species("变身后种族", bit + 80, 16, layout, undefined, "变身后性别")}
        {number("宝可梦等级", quick ? bit + 144 : stored ? base + 1 : bit + 5, quick ? 8 : 7, 100, 1)}
        {number("经验", quick ? bit + 288 : stored ? base + 101 : bit + 133, quick ? 32 : 24)}
        {!quick && choice("加入地点", stored ? base + 19 : bit + 12, 8, text.places)}
        {!quick && number("加入楼层", stored ? base + 27 : bit + 20, 7)}
        {stored && number("第一次进化等级", base + 35, 7, 100)}
        {stored && number("第二次进化等级", base + 42, 7, 100)}
        {number("聪慧度", quick ? bit + 176 : stored ? base + 49 : bit + 28, quick ? 16 : 10, 1023)}
        {!quick && choice("作战方针", tactics, 4, text.tactics)}
      </div>
      <h3>能力</h3>
      <div className="se-grid se-stats">
        {!stored && number("当前 HP", quick ? bit + 192 : bit + 81, quick ? 16 : 10, quick ? 32767 : 1023)}
        {number("最大 HP", hp, quick ? 16 : 10, quick ? 32767 : 1023, 1)}
        {quick && number("HP 增加量", bit + 224, 16, 32767)}
        {["攻击", "特攻", "防御", "特防"].map((name, i) => number(name, attack + i * 8, 8))}
        {!stored && bellyField("饱食度", belly)}
        {!stored && bellyField("最大饱食度", belly + 32)}
        {active && number("觉醒力量威力", bit + 449 + extra, 10)}
        {active && choice("觉醒力量属性", bit + 459 + extra, 5, text.elements)}
      </div>
      <h3>招式</h3>
      {[0, 1, 2, 3].map((i) => {
        const start =
          bit + (quick ? (sky ? 0x150 : 0x14f) * 8 + i * 48 : stored ? layout.nickname - 84 + i * 21 : 157 + i * 29);
        const moveBit = start + (quick ? 16 : stored ? 4 : 5);
        const ppBit = start + (quick ? 32 : 15);
        const boost = start + (quick ? 40 : stored ? 14 : 22);
        const id = read(data, start, 1) ? read(data, moveBit, quick ? 16 : 10) : 0;
        return (
          <div
            className="se-move"
            key={i}
          >
            <div className="se-grid">
              <Choice
                label={`招式 ${i + 1}`}
                value={id}
                options={moves}
                onChange={(value) => {
                  if (value === id) return;
                  const next = data.slice();
                  write(next, moveBit, quick ? 16 : 10, value);
                  if (!value || !id) {
                    write(next, start, 4, value ? 5 : 0);
                    write(next, boost, quick ? 8 : 7, 0);
                  }
                  if (!stored) write(next, ppBit, quick ? 8 : 7, value ? text.pp[value] : 0);
                  change(next);
                }}
              />
              {!!id && !stored && number(`当前 PP ${i + 1}`, ppBit, quick ? 8 : 7)}
              {!!id && number(`强化值 ${i + 1}`, boost, quick ? 8 : 7)}
            </div>
            {!!id && (
              <div className="se-flags">
                {i > 0 && toggle("与上一招连锁", start + 1)}
                {toggle("允许自动使用", start + 2)}
                {toggle("已设定", start + 3)}
                <small>基础 PP {text.pp[id]}</small>
              </div>
            )}
          </div>
        );
      })}
      {(!stored || !sky) && (
        <>
          <h3>携带道具</h3>
          <Item
            data={data}
            change={change}
            options={text.items}
            holders={holders}
            width={quick ? 16 : layout.width}
            bit={bit + (quick ? 0x4d * 8 : stored ? 204 : 281)}
            kind={quick ? "quick" : stored ? "simple" : "bag"}
          />
        </>
      )}
      {!quick && (
        <Collapse
          className="se-skills"
          expandIconPlacement="end"
          items={[
            {
              key: "skills",
              label: "聪慧技能",
              children: (
                <div className="se-grid">
                  {text.skills.map((name, id) => id > 0 && name && toggle(name, tactics - 69 + id))}
                </div>
              ),
            },
          ]}
        />
      )}
    </>
  );
}

export function Members({ sample, quick, selected, onSelect, onUpdate, onEdit }: MembersProps) {
  const { layout, roster } = sample;
  const sky = sample.edition === "eos";
  const [group, setGroup] = useState(-1);
  const [slot, setSlot] = useState(0);
  const [filter, setFilter] = useState("全部");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [checked, setChecked] = useState<number[]>([]);
  const [copied, setCopied] = useState<Uint8Array[]>([]);
  const [paste, setPaste] = useState<Uint8Array[]>([]);
  const [target, setTarget] = useState(0);
  const [invalidTarget, setInvalidTarget] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const stored = !quick && group < 0;
  const active = !quick && !stored;
  const data = quick ? sample.quick : sample.data;
  if (!data)
    return (
      <section className="se-panel se-empty">
        <h2>
          {read(sample.bytes, (layout.status + 40) * 8, 32) === 0xf1208 ? "快速存档已读取" : "没有可恢复的快速存档"}
        </h2>
      </section>
    );
  const rows: RecordSlot[] = [];
  const holders: string[] = [];
  if (stored) {
    for (const member of roster) {
      const { index, name, level, id } = member;
      const info = index < 2 ? labels[roles[index]] : sky && index < 5 ? "特别篇" : member.place;
      const status = member.active.length ? member.active.map((item) => item.group).join("、") + "出战" : "待机";
      rows.push({
        member,
        name,
        id,
        level,
        index,
        bit: layout.table * 8 + layout.stride * index,
        info: info + " · " + status,
      });
    }
  } else {
    const party = layout.party * 8;
    const partySize = layout.prefix + layout.activeSize * 4;
    const currentGroup = !quick
      ? group
      : sky
        ? layout.groups.findIndex((_, i) => read(sample.data, party + i * partySize, 1))
        : read(sample.data, party + partySize * 2, 2);
    const names = partyNames(sample, currentGroup);
    for (let i = 0; i < (quick ? 20 : 4); i++) {
      const partySlot = party + currentGroup * partySize + layout.prefix + i * layout.activeSize;
      const bit = quick ? (layout.entity + i * layout.size) * 8 : partySlot;
      if (quick ? read(data, bit + 16, 8) !== 1 : !read(data, bit, 1)) continue;
      const id = quick ? read(data, bit + 96, 16) : read(data, bit + 70, 11);
      const name = names[i] || pokemon(layout, id)?.species || "未知种族";
      if (i < 4) holders[i] = name;
      const level = quick ? read(data, bit + 144, 8) : read(data, bit + 5, 7);
      const info = quick ? (i < 4 ? "队伍成员" : "其他宝可梦") : `${layout.groups[group]} · 位置 ${i + 1}`;
      rows.push({ index: i, bit, id, name, level, info });
    }
  }
  const current = rows.find((item) => item.index === (stored ? selected : slot)) ?? rows[0];
  const search = query.trim();
  const filtered = rows.filter((item) => {
    const info = pokemon(layout, item.id);
    return (
      (search.startsWith("#")
        ? item.index + 1 === Number(search.slice(1))
        : [item.name, info?.species, info?.japanese, info?.dex.toString(), String(item.index + 1)].some((text) =>
            text?.includes(search),
          )) &&
      (!stored || filter === "全部" || (filter === "出战") === !!item.member?.active.length)
    );
  });
  const size = stored ? layout.stride : quick ? layout.size * 8 : layout.activeSize;
  const extension = (sky ? ".skypkm" : ".tdpkm") + (stored ? "" : quick ? "q" : "ex");
  const maxSlots = stored ? layout.count : quick ? 20 : 4;
  const targets = Array.from({ length: paste.length }, (_, i) => target + i);
  const targetRows = targets.map((index) => rows.find((row) => row.index === index));
  const canPaste = target + paste.length <= maxSlots && (stored || targetRows.every(Boolean));

  function change(next: Uint8Array, replace: Member[] = []) {
    if (quick) return onUpdate({ quick: next });
    if (stored) {
      if (replace.length) {
        for (const member of replace) syncMember(next, sample.data, layout, member, true);
      } else if (current.member) syncMember(next, sample.data, layout, current.member);
    }
    const list = readRoster(next, layout, []);
    if (typeof list === "string") return setError(list);
    const names: Partial<Names> = {};
    roles.forEach((role, i) => {
      if (list[i].name !== roster[i].name) names[role] = list[i].name;
    });
    setError("");
    onEdit(names, { data: next, roster: list });
  }

  function select(index: number) {
    if (stored) onSelect(index);
    else setSlot(index);
    setError("");
  }

  function prepare(records: Uint8Array[]) {
    setInvalidTarget(false);
    setTarget(current.index);
    setPaste(records);
  }

  async function importFiles(files: File[]) {
    const records = await Promise.all(files.map(async (file) => new Uint8Array(await file.arrayBuffer())));
    const padding = 8 - (size % 8);
    for (const [i, record] of records.entries()) {
      const id = read(record, padding + (stored ? layout.level + 7 : quick ? 96 : 70), quick ? 16 : 11);
      if (
        !files[i].name.toLowerCase().endsWith(extension) ||
        record.length !== (size + padding) / 8 ||
        !pokemon(layout, id) ||
        !read(record, padding + (quick ? 16 : 0), 1)
      ) {
        setError(`${files[i].name} 与当前日版记录格式不符，请选择 ${extension} 文件。`);
        return;
      }
      if (!quick && problem(decodeName(record.subarray(-10)))) {
        setError(`${files[i].name} 中的昵称无法使用。`);
        return;
      }
    }
    prepare(records);
  }

  function applyRecords() {
    const next = data!.slice();
    for (const [i, record] of paste.entries()) {
      const bit = stored ? layout.table * 8 + targets[i] * size : targetRows[i]!.bit;
      putRecord(next, bit, size, record);
      if (stored && !sky) write(next, bit + 1, 3, read(data!, bit + 1, 3));
      if (active) {
        write(next, bit, 5, read(data!, bit, 5));
        write(next, bit + 38, 32, read(data!, bit + 38, 32));
      }
      if (quick) {
        for (const [start, width] of [
          [0, 32],
          [32, 32],
          [112, 32],
          [152, 24],
        ]) {
          write(next, bit + start, width, read(data!, bit + start, width));
        }
      }
    }
    change(
      next,
      targetRows.flatMap((row) => (row?.member ? [row.member] : [])),
    );
    select(target);
    setFilter("全部");
    setQuery("");
    setPaste([]);
    setChecked([]);
  }

  const quickLocation = (layout.status + 44) * 8;
  return (
    <section className="se-panel se-editor se-expanded">
      <div className="se-heading">
        {quick ? (
          <h2>
            {layout.text.places[read(sample.bytes, quickLocation, 8)]} · 第 {read(sample.bytes, quickLocation + 8, 8)}{" "}
            层
          </h2>
        ) : (
          <div className="se-tabs">
            {["成员表", ...layout.groups].map((label, i) => (
              <button
                key={label}
                className="se-button"
                aria-pressed={group === i - 1}
                onClick={() => {
                  setGroup(i - 1);
                  setSlot(0);
                  setChecked([]);
                  setCopied([]);
                  setQuery("");
                  setError("");
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {current && (
          <div className="se-toolbar">
            <input
              type="file"
              hidden
              multiple={stored}
              ref={file}
              accept={extension}
              onChange={(event) => {
                const files = Array.from(event.target.files!);
                if (files.length) importFiles(files);
                event.target.value = "";
              }}
            />
            <button
              className="se-button se-secondary"
              onClick={() => file.current!.click()}
            >
              <Import />
              导入
            </button>
            <button
              className="se-button se-secondary"
              onClick={() =>
                downloadFile(`${current.index + 1}-${current.name}${extension}`, recordBits(data, current.bit, size))
              }
            >
              <Download />
              导出
            </button>
          </div>
        )}
      </div>
      {error && (
        <p
          className="se-error"
          role="alert"
        >
          {error}
        </p>
      )}
      {!current ? (
        <p className="se-empty">这支队伍没有出战成员。</p>
      ) : (
        <div className="se-split">
          <div className="se-list">
            <div className="se-input">
              <Search size={16} />
              <input
                type="search"
                aria-label="搜索成员"
                placeholder="昵称、种族或编号"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {stored && (
                <Select
                  aria-label="出战状态"
                  variant="borderless"
                  value={filter}
                  onChange={setFilter}
                  options={["全部", "出战", "待机"].map((value) => ({ value }))}
                />
              )}
            </div>
            {stored && (
              <div className="se-toolbar">
                <button
                  className="se-button se-secondary"
                  onClick={() => {
                    const list = checked.length ? rows.filter((row) => checked.includes(row.index)) : [current];
                    setCopied(list.map((item) => recordBits(data, item.bit, size)));
                  }}
                >
                  <Copy />
                  复制 {checked.length || 1} 只
                </button>
                <button
                  className="se-button se-secondary"
                  disabled={!copied.length}
                  onClick={() => prepare(copied)}
                >
                  粘贴{copied.length > 0 && ` ${copied.length} 只`}
                </button>
              </div>
            )}
            <div className="se-roster">
              {filtered.map((row) => {
                const info = pokemon(layout, row.id);
                return (
                  <div
                    key={row.index}
                    className="se-row"
                  >
                    {stored && (
                      <input
                        type="checkbox"
                        aria-label={`选择成员 ${row.index + 1}`}
                        checked={checked.includes(row.index)}
                        onChange={(event) =>
                          setChecked(
                            event.target.checked ? [...checked, row.index] : checked.filter((i) => i !== row.index),
                          )
                        }
                      />
                    )}
                    <button
                      className="se-button se-option"
                      aria-pressed={current.index === row.index}
                      onClick={() => select(row.index)}
                    >
                      {info && <Portrait id={info.portrait} />}
                      <span>
                        #{row.index + 1} {row.name} · Lv. {row.level}
                        <small>
                          {info?.species} {info?.gender} · {row.info}
                        </small>
                      </span>
                    </button>
                  </div>
                );
              })}
              {!filtered.length && <p>没有符合条件的成员</p>}
            </div>
          </div>
          <article
            className="se-detail"
            key={current.bit}
          >
            <Details
              sample={sample}
              data={data}
              row={current}
              quick={quick}
              stored={stored}
              holders={holders}
              change={change}
            />
          </article>
        </div>
      )}
      {!!paste.length && (
        <Modal
          title="写入宝可梦"
          action="确认写入"
          disabled={!canPaste || invalidTarget}
          onConfirm={applyRecords}
          onClose={() => setPaste([])}
        >
          <p>覆盖 {paste.length} 条记录</p>
          {stored && (
            <Numeric
              label="起始成员编号"
              min={1}
              max={maxSlots}
              value={target + 1}
              onChange={(value) => setTarget(value - 1)}
              onInvalid={setInvalidTarget}
            />
          )}
          {targetRows.map((row, i) => (
            <p key={i}>
              #{targets[i] + 1} {row?.name ?? "空位"} → {quick ? "迷宫宝可梦" : decodeName(paste[i].subarray(-10))}
            </p>
          ))}
          {!canPaste && <p role="alert">目标位置超出范围。</p>}
        </Modal>
      )}
    </section>
  );
}
