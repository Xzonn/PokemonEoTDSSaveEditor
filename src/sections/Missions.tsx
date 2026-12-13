import { useState } from "react";
import { Tooltip } from "antd";
import { Choice, fields } from "../components/Fields";
import type { EditProps } from "../components/Fields";
import { pokemon } from "../data/pokemon";
import { read, write } from "../save/save";

const statuses = ["空位", "", "", "", "暂停", "接受", "完成"];
const types = [
  "救助委托人",
  "救助目标",
  "护送委托人",
  "共同探险",
  "共同寻找道具",
  "带路",
  "寻找道具",
  "递送道具",
  "寻找目标",
  "夺回道具",
  "逮捕通缉犯",
];
const rewards = ["金钱", "金钱和其他奖励", "道具", "道具和其他奖励", "专属道具", "隐藏金钱", "特殊奖励"];

export function Missions({ sample, onUpdate }: EditProps) {
  const { data, layout } = sample;
  const { missions, missionSize, missionCount, text } = layout;
  const sky = layout.edition === "eos";
  const kinds = sky ? [...types, "挑战书", "藏宝备忘录", "", "特殊委托"] : [...types, "", "特殊委托"];
  const [index, setIndex] = useState(0);
  const { choice, number, species } = fields(data, (next) => onUpdate({ data: next }));
  const bit = missions + index * missionSize;
  const item = bit + (sky ? 45 : 34);
  const kind = read(data, bit + 4, 4);
  const reward = read(data, item + 10, 4);
  const restriction = read(data, item + 25, 1);
  const dungeons = text.places.slice();
  dungeons[255] = "无";
  const slots = Array.from({ length: missionCount }, (_, i) => {
    const start = missions + i * missionSize;
    const status = read(data, start, 4);
    const type = read(data, start + 4, 4);
    const location = start + (sky ? 106 : 95);
    const dungeon = text.places[read(data, location, 8)];
    const floor = read(data, location + 8, 8);
    const client = pokemon(layout, read(data, start + 12, 11));
    return { status, type, dungeon, floor, client };
  });

  return (
    <section className="se-panel se-editor se-expanded">
      <div className="se-heading">
        <h2>委托任务</h2>
        <span>
          {slots.filter((slot) => slot.status).length} / {missionCount}
        </span>
      </div>
      <div className="se-split">
        <div className="se-list">
          <div className="se-roster">
            {slots.map(({ status, type, dungeon, floor, client }, i) => (
              <button
                key={i}
                className="se-button se-option"
                aria-pressed={index === i}
                onClick={() => setIndex(i)}
              >
                <small>#{i + 1}</small>
                {status ? (
                  <span>
                    {kinds[type] || `委托 ${type}`} · {client?.species}
                    <small>
                      {dungeon} {floor} 层 · {statuses[status] || `状态 ${status}`}
                    </small>
                  </span>
                ) : (
                  "空位"
                )}
              </button>
            ))}
          </div>
        </div>
        <article
          className="se-detail"
          key={index}
        >
          <h3>委托 #{index + 1}</h3>
          <div className="se-grid">
            {choice("任务状态", bit, 4, statuses)}
            {!!slots[index].status && (
              <>
                {choice("任务种类", bit + 4, 4, kinds)}
                <Tooltip title="同一类委托的不同形式，具体含义随任务种类变化。">
                  <div>{number("任务子种类", bit + 8, 4)}</div>
                </Tooltip>
                {choice("迷宫", item + 61, 8, dungeons)}
                {number("楼层", item + 69, 8)}
                {sky && (
                  <Tooltip title="指定任务楼层使用的特殊地图，楼层数由“楼层”单独设置。">
                    <div>{number("特殊地图编号", bit + 122, 8)}</div>
                  </Tooltip>
                )}
                <Tooltip title="游戏根据这个数值选取委托标题和描述的措辞。">
                  <div>{number("标题与描述生成值", item + 37, 24)}</div>
                </Tooltip>
              </>
            )}
          </div>
          {!!slots[index].status && (
            <>
              <h3>委托人与目标</h3>
              <div className="se-grid">
                {species("委托人", bit + 12, 11, layout, "无", "委托人性别")}
                {species("目标", bit + 23, 11, layout, "无", "目标性别")}
                {sky && species("额外目标", bit + 34, 11, layout, "无", "额外目标性别")}
              </div>
              <h3>委托条件</h3>
              <div className="se-grid">
                {[4, 6, 7, 9].includes(kind) && choice("要求的道具", item, 10, text.items.slice(0, 1024), "item")}
                <Choice
                  label="同行条件"
                  value={restriction}
                  options={["属性", "种族"]}
                  onChange={(value) => {
                    if (value === restriction) return;
                    const next = data.slice();
                    write(next, item + 25, 12, value);
                    onUpdate({ data: next });
                  }}
                />
                {restriction
                  ? species("同行种族", item + 26, 11, layout, "无限制", "同行性别")
                  : choice("同行属性", item + 26, 11, text.elements)}
              </div>
              <h3>奖励</h3>
              <div className="se-grid">
                {choice("奖励种类", item + 10, 4, rewards)}
                {[2, 3, 4].includes(reward) && choice("奖励道具", item + 14, 11, text.items, "item")}
              </div>
            </>
          )}
        </article>
      </div>
    </section>
  );
}
