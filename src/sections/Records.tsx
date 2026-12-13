import { useState } from "react";
import { Search } from "lucide-react";
import { ItemIcon, PokemonIcon } from "../components/Artwork";
import { fields, Toggle } from "../components/Fields";
import type { EditProps } from "../components/Fields";
import { pokedex, pokemonById } from "../data/pokemon";
import { read, write } from "../save/save";

function Collection({ sample, onUpdate }: EditProps) {
  const { layout, data } = sample;
  const sky = layout.edition === "eos";
  const [tab, setTab] = useState(0);
  const [query, setQuery] = useState("");
  const [recorded, setRecorded] = useState(false);
  const { names, forms } = pokedex(layout);
  const speciesIcon = (dex: number) => <PokemonIcon sprite={pokemonById[forms[dex][0].id].sprites[0]} />;
  const log = layout.time + 32;
  const counts = log + (sky ? 188 : 141);
  const start = log + (sky ? 345 : 247);
  const groups = [
    { label: "招募记录", options: names, bit: start, count: counts, width: 14, renderIcon: speciesIcon },
    { label: "战斗记录", options: names, bit: start + 1184, count: counts + 14, width: 14, renderIcon: speciesIcon },
    { label: "招式记录", options: layout.text.learnedMoves, bit: start + 2368, count: counts + 28, width: 9 },
    {
      label: "道具收集",
      options: layout.text.items,
      bit: start + 2912,
      renderIcon: (id: number) => <ItemIcon id={id} />,
    },
  ];
  const { label, bit, options, count, width, renderIcon } = groups[tab];
  const entries = options.flatMap((name, id) => (id && name ? [{ id, name, checked: read(data, bit + id, 1) }] : []));
  const total = entries.filter((entry) => entry.checked).length;
  const search = query.trim().replace(/^#?0*(?=\d)/, "");
  const matches = entries.filter(
    ({ id, name, checked }) => (!recorded || checked) && (name.includes(search) || String(id).includes(search)),
  );

  function change(results: typeof matches, value: number) {
    const next = data.slice();
    let updated = total;
    for (const { id, checked } of results) {
      if (checked === value) continue;
      write(next, bit + id, 1, value);
      updated += value - checked;
    }
    if (count !== undefined) write(next, count, width, updated);
    onUpdate({ data: next });
  }

  return (
    <div className="se-collection">
      <div className="se-heading">
        <div className="se-tabs">
          {groups.map((group, index) => (
            <button
              key={group.label}
              className="se-button"
              aria-pressed={tab === index}
              onClick={() => {
                setTab(index);
                setQuery("");
                setRecorded(false);
              }}
            >
              {group.label}
            </button>
          ))}
        </div>
        <span>
          {total} / {entries.length}
        </span>
      </div>
      <div className="se-toolbar">
        <div className="se-input">
          <Search size={16} />
          <input
            type="search"
            aria-label={`搜索${label}`}
            placeholder="搜索名称或编号"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Toggle
          label="仅显示已记录"
          value={Number(recorded)}
          onChange={(value) => setRecorded(!!value)}
        />
        <button
          className="se-button se-secondary"
          disabled={!matches.some((entry) => !entry.checked)}
          onClick={() => change(matches, 1)}
        >
          全选当前结果
        </button>
        <button
          className="se-button se-secondary"
          disabled={!matches.some((entry) => entry.checked)}
          onClick={() => change(matches, 0)}
        >
          清空当前结果
        </button>
      </div>
      <div
        className="se-grid se-entries"
        key={label}
      >
        {matches.map((entry) => (
          <Toggle
            key={entry.id}
            label={`#${entry.id} ${entry.name}`}
            icon={renderIcon?.(entry.id)}
            value={entry.checked}
            onChange={(value) => change([entry], value)}
          />
        ))}
        {!matches.length && <p>没有符合条件的记录</p>}
      </div>
    </div>
  );
}

export function Records({ sample, onUpdate }: EditProps) {
  const { data, layout } = sample;
  const { number, choice, species } = fields(data, (next) => onUpdate({ data: next }));
  const sky = sample.edition === "eos";
  const egg = layout.inventory + layout.egg;
  const log = layout.time + 32;
  const score = log + (sky ? 4873 : 4359) - 176;
  return (
    <section className="se-panel se-editor se-expanded">
      <div className="se-heading">
        <h2>冒险记录</h2>
      </div>
      <div className={sky ? "se-grid se-records" : "se-grid"}>
        {number("冒险次数", layout.adventures, 32)}
        {choice(
          "窗口边框",
          layout.frame,
          sky ? 3 : 2,
          Array.from({ length: sky ? 8 : 4 }, (_, i) => `样式 ${i + 1}`),
        )}
        {number("通过迷宫次数", log, 20)}
        {number("救助好友次数", log + 20, 20)}
        {number("进化次数", log + 40, 20)}
        {sky &&
          ["单层击败数量", "倒下次数", "孵化次数", "大宝藏中奖次数", "回收次数", "赠礼次数"].map((label, i) =>
            number(label, log + 225 + i * 20, 20),
          )}
      </div>
      <h3>看守游戏成绩</h3>
      <div className="se-grid">{Array.from({ length: 5 }, (_, i) => number(`第 ${i + 1} 名`, score + i * 32, 32))}</div>
      <h3>吉利蛋培育屋</h3>
      <div className="se-grid">
        {species("蛋的种族", egg, 12, layout, "没有寄养的蛋")}
        {number("剩余天数", egg + 24, 8)}
      </div>
      <Collection
        sample={sample}
        onUpdate={onUpdate}
      />
    </section>
  );
}
