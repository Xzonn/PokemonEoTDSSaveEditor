import { useState } from "react";
import { displayName, labels, originalFor, roles } from "../save/names";
import type { NameKey, Role, Sample } from "../save/types";
import { Portrait, StandingSprite } from "./Artwork";

interface PreviewProps {
  sample: Sample;
  speaker: Role;
  active: Exclude<NameKey, "team">;
  onActivate: (role: Role) => void;
  showOriginals: boolean;
}

export function Preview({ sample, speaker, active, onActivate, showOriginals }: PreviewProps) {
  const [japanese, setJapanese] = useState(false);
  const { names } = sample;
  const other = speaker === "hero" ? "partner" : "hero";
  const fields: NameKey[] = ["team", ...roles];
  if (showOriginals) fields.push(originalFor.hero, originalFor.partner);
  const listener = displayName(names[other], japanese);
  const team = displayName(names.team, japanese);

  return (
    <section className="se-panel se-preview">
      <div className="se-heading">
        <h2>游戏内预览</h2>
        <div className="se-tabs">
          <button
            className="se-button"
            aria-pressed={!japanese}
            onClick={() => setJapanese(false)}
          >
            汉化版
          </button>
          <button
            className="se-button"
            aria-pressed={japanese}
            onClick={() => setJapanese(true)}
          >
            日版原版
          </button>
        </div>
      </div>
      <div className="se-frame">
        <div className="se-screen">
          <div className="se-sprites">
            {roles.map((role, index) => {
              const member = sample.roster[index];
              const [, y] = member.origin;
              return (
                <button
                  className="se-button se-sprite"
                  key={role}
                  aria-label={`切换到${labels[role]}对话`}
                  aria-pressed={speaker === role}
                  onClick={() => onActivate(role)}
                >
                  {speaker === role && (
                    <svg
                      className="se-marker"
                      viewBox="0 0 10 7"
                      aria-hidden="true"
                      style={{ bottom: `calc(${(y - member.spriteTop) / 32}em + 6px)` }}
                    >
                      <path
                        fill="#FFD966"
                        d="M0 0h10L5 7z"
                      />
                    </svg>
                  )}
                  <StandingSprite member={member} />
                </button>
              );
            })}
          </div>
          <div className="se-message">
            <Portrait id={sample.roster[roles.indexOf(speaker)].portrait} />
            <div className="se-dialogue">
              <b>{displayName(names[active]!, japanese)}</b>
              {japanese ? (
                <p lang="ja">
                  さあ、<em>{listener}</em>！<br />
                  <em>{team}</em>、しゅっぱつ！
                </p>
              ) : (
                <p>
                  走吧，<em>{listener}</em>！<br />
                  <em>{team}</em>，出发！
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
      <table className="se-comparison">
        <thead>
          <tr>
            <th>项目</th>
            <th>汉化版显示</th>
            <th>日版原版显示</th>
          </tr>
        </thead>
        <tbody>
          {fields.map((key) => {
            const chinese = displayName(names[key]!, false);
            const original = displayName(names[key]!, true);
            return (
              <tr key={key}>
                <th scope="row">{labels[key]}</th>
                <td>{chinese}</td>
                <td>
                  {chinese === original ? (
                    original
                  ) : (
                    <span className="se-mapped">
                      {original}
                      <small>含汉字</small>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
