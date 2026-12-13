import type { Layout } from "../save/save";
import { parseTSV } from "./parser";
import raw from "./pokemon.txt?raw";
import spriteText from "./sprite.txt?raw";

const pokemonData = parseTSV(raw, (row) => ({
  id: Number(row["编号"]),
  dex: Number(row["全国图鉴编号"]),
  species: row["中文名"],
  formName: row["形态名"],
  japanese: row["日文名"],
  timeName: row["时暗名称"],
  skyOnly: row["版本"] === "空",
  genders: [Number(row["性别"]), Number(row["第二性别"])],
  sprites: [Number(row["图标"]), Number(row["第二图标"] || row["图标"])],
  x: Number(row["头像X"]),
  y: Number(row["头像Y"]),
}));

export const pokemonById = Object.fromEntries(pokemonData.map((entry) => [entry.id, entry]));

const sprites = parseTSV(spriteText, (row) => ({
  id: Number(row["编号"]),
  x: Number(row.X),
  y: Number(row.Y),
  width: Number(row["宽度"]),
  height: Number(row["高度"]),
  origin: [Number(row["原点X"]), Number(row["原点Y"])],
  spriteTop: Number(row["顶部"]),
  offsetX: Number(row["居中偏移X"]),
  offsetY: Number(row["居中偏移Y"]),
}));

export const spriteById = Object.fromEntries(sprites.map((sprite) => [sprite.id, sprite]));

export function pokemon(layout: Layout, id: number) {
  const base = id % 600;
  const entry = pokemonById[base];
  const time = layout.edition === "eotd";
  if (!entry || id >= 1200 || (time && entry.skyOnly)) return;
  const variant = id < 600 ? 0 : 1;
  const sprite = entry.sprites[variant];
  const { origin, spriteTop } = spriteById[sprite];
  return {
    id,
    species: time && entry.timeName ? entry.timeName : entry.species,
    japanese: entry.japanese,
    dex: entry.dex,
    gender: ["", "♂", "♀", "无性别"][entry.genders[variant]],
    sprite,
    portrait: base,
    origin,
    spriteTop,
  };
}

export function pokedex(layout: Layout) {
  const names: string[] = [];
  const forms: { id: number; name: string }[][] = [];
  for (const { id, dex, species, formName, skyOnly } of pokemonData) {
    if (!dex || (layout.edition === "eotd" && skyOnly)) continue;
    const group = (forms[dex] ??= []);
    names[dex] = species;
    group.push({ id, name: formName });
  }
  return { names, forms };
}

export function genderVariants(id: number) {
  const base = id % 600;
  return [base, base + 600].filter((_, index) => [1, 2].includes(pokemonById[base]?.genders[index]));
}

export function withGender(id: number, previous: number) {
  if (id === previous % 600) return previous;
  const gender = pokemonById[previous % 600]?.genders[previous < 600 ? 0 : 1];
  return gender === 2 && pokemonById[id].genders[1] === 2 ? id + 600 : id;
}
