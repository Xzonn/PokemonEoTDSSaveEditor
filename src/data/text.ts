import itemText from "./item.txt?raw";
import locationText from "./location.txt?raw";
import moveText from "./move.txt?raw";
import { parseTSV } from "./parser";
import rankText from "./rank.txt?raw";
import skillText from "./skill.txt?raw";
import tacticText from "./tactic.txt?raw";
import typeText from "./type.txt?raw";

const ranks = parseTSV(rankText, (row) => row["中文名"]);
const skills = parseTSV(skillText, (row) => row["中文名"]);
const tactics = parseTSV(tacticText, (row) => row["中文名"]);
const elements = parseTSV(typeText, (row) => row["中文名"]);

const entry = (row: Record<string, string>) => ({
  id: Number(row["编号"]),
  edition: row["版本"],
  name: row["中文名"],
});

const itemData = parseTSV(itemText, (row) => ({ ...entry(row), icon: Number(row["图标"]) }));
export const itemIcons = Object.fromEntries(itemData.map((item) => [item.id, item.icon]));
const locationData = parseTSV(locationText, entry);
const moveData = parseTSV(moveText, (row) => ({ ...entry(row), pp: Number(row.PP) }));

export function gameText(edition: "空" | "时暗") {
  const items: string[] = [];
  const places: string[] = [];
  const moves: string[] = [];
  const pp: number[] = [];
  const included = (row: ReturnType<typeof entry>) => !row.edition || row.edition === edition;
  for (const item of itemData.filter(included)) items[item.id] = item.name;
  for (const location of locationData.filter(included)) places[location.id] = location.name;
  for (const move of moveData.filter(included)) {
    moves[move.id] = move.name;
    pp[move.id] = move.pp;
  }
  const learnedMoves = moves.map((name, id) =>
    id > 0 &&
    id !== 352 &&
    id !== 467 &&
    (edition === "空" || id !== 468) &&
    (id < 355 || id === 360 || id === 394 || id >= 430)
      ? name
      : "",
  );
  return { ranks, skills, tactics, elements, items, places, moves, learnedMoves, pp };
}
