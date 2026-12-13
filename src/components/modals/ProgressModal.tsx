import { useState } from "react";
import { Check } from "lucide-react";
import type { Sample } from "../../save/types";
import { Modal } from "./Modal";

interface ProgressProps {
  copies: Sample[];
  onSelect: (sample: Sample) => void;
  onClose: () => void;
}

export function ProgressModal({ copies, onSelect, onClose }: ProgressProps) {
  const [selected, setSelected] = useState<Sample>();
  return (
    <Modal
      title="选择存档进度"
      action="使用所选进度"
      disabled={!selected}
      onClose={onClose}
      onConfirm={() => onSelect(selected!)}
    >
      <p>所选进度将覆盖主存档和备份。</p>
      {copies.map((copy, index) => {
        const other = copies[1 - index].roster;
        const different = copy.roster.filter(
          (member) =>
            !other.some(
              (item) =>
                item.index === member.index &&
                item.name === member.name &&
                item.level === member.level &&
                item.id === member.id,
            ),
        );
        return (
          <button
            key={index}
            className="se-button se-option"
            aria-pressed={selected === copy}
            onClick={() => setSelected(copy)}
          >
            <span>
              {copy.source ? "备份" : "主存档"} · {copy.names.team}
              <small>
                {copy.time} · {copy.points} 积分 · {copy.roster.length} 名成员
              </small>
              {different.map((member) => (
                <small key={member.index}>
                  #{member.index + 1} {member.name}（{member.species}）Lv. {member.level}
                </small>
              ))}
            </span>
            {selected === copy && <Check />}
          </button>
        );
      })}
    </Modal>
  );
}
