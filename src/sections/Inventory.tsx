import { useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { partyNames, read } from "../save/save";
import { ItemIcon } from "../components/Artwork";
import { fields, Item, itemParameter, Toggle } from "../components/Fields";
import type { EditProps } from "../components/Fields";

export function Inventory({ sample, onUpdate }: EditProps) {
  const { layout, data } = sample;
  const { inventory, groups, width, text } = layout;
  const sky = sample.edition === "eos";
  const tabs = ["背包", "仓库", "变隐龙商店", ...(sky ? ["不良蛙交换店"] : [])];
  const [tab, setTab] = useState(0);
  const [group, setGroup] = useState(0);
  const [shop, setShop] = useState(0);
  const [selected, setSelected] = useState(0);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [occupied, setOccupied] = useState(true);
  const change = (next: Uint8Array) => onUpdate({ data: next });
  const { number } = fields(data, change);
  const money = inventory + layout.money;
  const stride = width * 2 + 11;
  const kind = tab === 0 ? "bag" : tab === 3 ? "swap" : "simple";
  const slots = Array.from({ length: [50, 1000, 12, 8][tab] }, (_, i) => {
    const bit = [
      inventory + (group * 50 + i) * stride,
      inventory + layout.storage + i * width,
      inventory + layout.shop + (shop * 12 + i) * width * 2,
      0xb475 * 8 + i * width,
    ][tab];
    const quantity = tab === 1 ? bit + 1000 * width : undefined;
    const id = tab === 0 ? (read(data, bit, 1) ? read(data, bit + 8 + width, width) : 0) : read(data, bit, width);
    const amount = read(data, quantity ?? bit + (tab === 0 ? 8 : width), width);
    const label = tab === 2 ? (i < 8 ? "道具店 " : "精品店 ") + ((i % 8) + 1) : `#${i + 1}`;
    return { bit, quantity, id, amount, label, index: i, name: id ? text.items[id] || `道具 ${id}` : "空位" };
  });
  const empty = slots.find((slot) => !slot.id);
  const filtered = slots.filter(
    (item) =>
      (!occupied || item.id) && [item.name, String(item.id), item.label].some((text) => text.includes(query.trim())),
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  const currentPage = Math.min(page, pages - 1);
  const visible = filtered.slice(currentPage * 20, currentPage * 20 + 20);
  const current = visible.find((slot) => slot.index === selected) ?? visible[0];
  function reset() {
    setPage(0);
    setQuery("");
    setOccupied(true);
    setSelected(0);
  }
  return (
    <section className="se-panel se-editor se-expanded">
      <div className="se-heading">
        <h2>金钱</h2>
      </div>
      <div className="se-grid se-money">
        {groups.map((name, i) => number(name + "随身金钱", money + 24 * i, 24))}
        {number("银行存款", money + 24 * groups.length, 24)}
      </div>
      <div className="se-heading">
        <div className="se-tabs">
          {tabs.map((title, i) => (
            <button
              className="se-button"
              key={title}
              aria-pressed={tab === i}
              onClick={() => {
                reset();
                setTab(i);
              }}
            >
              {title}
            </button>
          ))}
        </div>
        {tab === 0 && (
          <div className="se-tabs">
            {groups.map((name, i) => (
              <button
                className="se-button"
                key={name}
                aria-pressed={group === i}
                onClick={() => {
                  reset();
                  setGroup(i);
                }}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        {tab === 2 && sky && (
          <div className="se-tabs">
            {["第一组", "第二组"].map((name, i) => (
              <button
                className="se-button"
                key={name}
                aria-pressed={shop === i}
                onClick={() => {
                  reset();
                  setShop(i);
                }}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="se-split">
        <div className="se-list">
          <div className="se-input">
            <Search size={16} />
            <input
              type="search"
              aria-label="搜索道具"
              placeholder="道具名称、编号或位置"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(0);
              }}
            />
          </div>
          <div className="se-toolbar">
            <button
              className="se-button se-secondary"
              disabled={!empty}
              onClick={() => {
                setQuery("");
                setOccupied(false);
                setSelected(empty!.index);
                setPage(Math.floor(empty!.index / 20));
              }}
            >
              新增道具
            </button>
            <span>
              {slots.filter((slot) => slot.id).length} / {slots.length}
            </span>
          </div>
          <div className="se-toolbar">
            <Toggle
              label="隐藏空位"
              value={+occupied}
              onChange={(v) => {
                setOccupied(!!v);
                setPage(0);
              }}
            />
            <button
              className="se-button"
              aria-label="上一页"
              disabled={!currentPage}
              onClick={() => setPage(currentPage - 1)}
            >
              <ChevronLeft />
            </button>
            {currentPage + 1} / {pages}
            <button
              className="se-button"
              aria-label="下一页"
              disabled={currentPage + 1 >= pages}
              onClick={() => setPage(currentPage + 1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="se-roster">
            {visible.map((item) => (
              <button
                className="se-button se-option"
                key={item.index}
                aria-pressed={current.index === item.index}
                onClick={() => setSelected(item.index)}
              >
                <small>{item.label}</small>
                <ItemIcon id={item.id} />
                {item.name}
                {tab !== 3 && itemParameter(item.id) === "数量" && <small>× {item.amount}</small>}
                {tab !== 3 && itemParameter(item.id) === "宝箱内容" && item.amount > 0 && (
                  <small>{text.items[item.amount]}</small>
                )}
              </button>
            ))}
            {!filtered.length && <p>没有符合条件的道具</p>}
          </div>
        </div>
        {current && (
          <div className="se-detail">
            <h3>
              {tab === 0 && groups[group]}
              {tabs[tab]} · {current.label}
            </h3>
            <Item
              key={current.bit}
              data={data}
              change={change}
              options={text.items}
              holders={partyNames(sample, group)}
              bit={current.bit}
              quantity={current.quantity}
              kind={kind}
              width={width}
            />
          </div>
        )}
      </div>
    </section>
  );
}
