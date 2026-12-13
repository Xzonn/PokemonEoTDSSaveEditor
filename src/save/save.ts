import { decodeName, encodeName, fullWidth, originalFor, roles } from "./names";
import { pokemon } from "../data/pokemon";
import { gameText } from "../data/text";
import type { Member, Names, Progress, Sample } from "./types";

const sky = {
  edition: "eos",
  magic: "POKE_DUN_SORA",
  version: 0x09011416,
  length: 0xb60c,
  backup: 0xc800,
  page: 0x18000,
  status: 0x1ea00,
  cursors: [6, 3, 0, 6, 1, null, 7, 3, 4, 0, 0],
  table: 0x464,
  count: 555,
  stride: 362,
  level: 1,
  nickname: 282,
  party: 0x83cf,
  prefix: 81,
  activeSize: 546,
  groups: ["主线", "特别篇", "好友救助"],
  team: 0x994e,
  points: 0x9953,
  time: 0x995e * 8 + 22,
  friends: 0xb4c0,
  thresholds: [0, 100, 300, 1600, 3200, 5000, 7500, 10500, 13500, 17000, 21000, 25000, 100000],
  text: gameText("空"),
  inventory: 0x8ba2 * 8,
  width: 11,
  storage: 4950,
  shop: 26950,
  money: 27478,
  egg: 27574,
  missions: 0xb23e * 8,
  missionSize: 130,
  missionCount: 26,
  adventures: 0x89ab * 8 + 3624,
  frame: 0x995e * 8 + 2,
  quick: 0x19000,
  entity: 0x3170,
  size: 428,
};
const time = {
  edition: "eotd",
  magic: "POKE_DUN_TOKI_YAMI",
  version: 0x07071712,
  length: 0xdc2c,
  backup: 0x10000,
  page: 0x1f000,
  status: 0x2e000,
  cursors: [4, 4, 4, 5, 1, null, 1, 1, 0, 0],
  table: 0x460,
  count: 552,
  stride: 388,
  level: 4,
  nickname: 308,
  party: 0x83cb,
  prefix: 0,
  activeSize: 544,
  groups: ["主线", "好友救助"],
  team: 0x96f7,
  points: 0x96fd,
  time: 0x9707 * 8 + 18,
  friends: 0xdae0,
  thresholds: [0, 100, 400, 1600, 3200, 6000, 10000, 15000, 77777],
  text: gameText("时暗"),
  inventory: 0x8b71 * 8,
  width: 10,
  storage: 3101,
  shop: 23101,
  money: 23341,
  egg: 23413,
  missions: 0xafdf * 8,
  missionSize: 111,
  missionCount: 24,
  adventures: 0x89a7 * 8 + 3260,
  frame: 0x9707 * 8 + 2,
  quick: 0x20000,
  entity: 0x308e,
  size: 427,
};
const titles = { eos: "空之探险队", eot: "时之探险队", eod: "暗之探险队" };
const nam1 = 0x314d414e;
export type Layout = typeof sky;

export const originalSpecies = { hero: 0xbe * 8, partner: 0xc0 * 8 };

export function defaultNames({ data, layout, roster: [hero, partner] }: Sample) {
  const chinese: Names = { team: "宝可同伴", hero: hero.species, partner: partner.species };
  const japanese: Names = { team: "ポケダンズ", hero: hero.japanese, partner: partner.japanese };
  if (layout === sky) {
    for (const role of roles) {
      const original = pokemon(layout, read(data, originalSpecies[role], 16));
      if (!original?.dex) continue;
      chinese[originalFor[role]] = original.species;
      japanese[originalFor[role]] = original.japanese;
    }
  }
  return { chinese, japanese };
}

export function read(data: Uint8Array, bit: number, length: number) {
  let value = 0;
  for (let i = 0; i < length; i++, bit++) value |= ((data[bit >> 3] >> (bit & 7)) & 1) << i;
  return value >>> 0;
}

export function write(data: Uint8Array, bit: number, length: number, value: number) {
  for (let i = 0; i < length; i++, bit++) {
    const mask = 1 << (bit & 7);
    data[bit >> 3] = (data[bit >> 3] & ~mask) | ((value >>> i) & 1 ? mask : 0);
  }
}

function checksum(view: DataView) {
  let sum = 0;
  for (let i = 4; i < view.byteLength; i += 4) sum += view.getUint32(i, true);
  return sum >>> 0;
}

function readProgress(
  bytes: Uint8Array,
  file: string,
  layout: Layout,
  source: number,
  allowRepair: boolean,
): Sample | string {
  const data = bytes.subarray(source, source + layout.length);
  const view = new DataView(data.buffer, data.byteOffset, data.length);
  if (view.getUint8(0x34) !== 0 && view.getUint8(0x34) !== 0xff) return "请使用日版原版或汉化版存档";
  const damaged = view.getUint32(0, true) !== checksum(view);
  if (damaged && !allowRepair) return "校验值不符";
  if (view.getUint32(0x38, true) !== 1) return "剧情版本不匹配（0x38）";
  for (const [index, cursor] of layout.cursors.entries()) {
    const offset = 0x438 + index * 4;
    if (cursor !== null && view.getUint32(offset, true) !== cursor)
      return `数据区位游标不匹配（0x${offset.toString(16)}）`;
  }
  const page = layout.page + (source ? 0x100 : 0);
  function shortName(offset: number, slot: number) {
    const low = data.subarray(offset, offset + 5);
    const start = page + 4 + slot * 10;
    if (read(bytes, page * 8, 32) === nam1 && low.every((byte, i) => byte === bytes[start + i])) {
      return decodeName(bytes.subarray(start, start + 10));
    }
    return decodeName(low);
  }

  const isSky = layout === sky;
  const warnings: string[] = [];
  const roster = readRoster(data, layout, warnings);
  if (typeof roster === "string") return roster;
  const names: Names = { team: shortName(layout.team, 0), hero: roster[0].name, partner: roster[1].name };
  if (isSky) {
    names.heroOriginal = decodeName(data.subarray(0x13f, 0x149));
    names.partnerOriginal = decodeName(data.subarray(0x149, 0x153));
  }
  const friends: Record<number, string> = {};
  for (let i = 0; i < 16; i++) {
    const offset = layout.friends + i * 5;
    if (data[offset]) friends[i] = shortName(offset, i + 1);
  }
  const seconds = read(data, layout.time, 32);
  const duration = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  const original: Progress = {
    names,
    roster,
    friends,
    time: duration.map((n) => String(n).padStart(2, "0")).join(":"),
    points: view.getUint32(layout.points, true),
  };
  const edition = isSky ? "eos" : /eod|暗|yami|darkness/i.test(file) ? "eod" : "eot";
  const title = isSky || /eod|暗|yami|darkness|eot|时|時|toki|time/i.test(file) ? titles[edition] : "时／暗之探险队";
  const limit = isSky && !read(data, (0x38 + 0x18f) * 8 + 22, 1) ? 9 : layout.thresholds.length;
  const ranks = layout.thresholds.slice(0, limit).map((points, i) => ({ points, name: layout.text.ranks[i] }));
  const state = read(bytes, (layout.status + 40) * 8, 32);
  const quick =
    state === 0xf1207 &&
    view.getUint32(44, true) === 2 &&
    read(bytes, (layout.quick + layout.entity) * 8, 16) === 0x55aa
      ? bytes.subarray(layout.quick, layout.quick + 0x5800)
      : null;
  if (damaged) warnings.push("常规存档校验值不符，下载时将自动修复。");
  if (quick && checksum(new DataView(bytes.buffer, quick.byteOffset, quick.length)) !== read(quick, 0, 32))
    warnings.push("快速存档校验值不符，下载时将自动修复。");
  return {
    ...original,
    original,
    edition,
    title,
    file,
    bytes,
    source,
    rebuild: false,
    warnings,
    ranks,
    layout,
    data,
    quick,
  };
}

export function readRoster(data: Uint8Array, layout: Layout, warnings: string[]) {
  const isSky = layout === sky;
  const roster: Member[] = [];
  for (let index = 0; index < layout.count; index++) {
    const bit = layout.table * 8 + index * layout.stride;
    if (!read(data, bit, 1)) continue;
    const id = read(data, bit + layout.level + 7, 11);
    const species = pokemon(layout, id);
    if (!species) return `无法识别成员 ${index + 1} 的种族`;
    const place = read(data, bit + layout.level + 18, 8);
    const name = decodeName(Uint8Array.from({ length: 10 }, (_, i) => read(data, bit + layout.nickname + i * 8, 8)));
    const moves = Array.from({ length: 4 }, (_, i) => {
      const move = bit + layout.nickname - 84 + i * 21;
      return read(data, move, 1) ? read(data, move + 4, 10) : 0;
    });
    roster.push({
      index,
      name,
      moves,
      active: [],
      level: read(data, bit + layout.level, 7),
      ...species,
      place: layout.text.places[place] ?? `地点编号 ${place}`,
    });
  }
  if (roster[0]?.index !== 0 || roster[1]?.index !== 1) return "尚未登记主角和搭档";
  for (const [index, group] of layout.groups.entries()) {
    const base = layout.party * 8 + index * (layout.prefix + layout.activeSize * 4);
    for (let slot = 0; slot < 4; slot++) {
      const bit = base + layout.prefix + slot * layout.activeSize;
      if (!read(data, bit, 1)) continue;
      const link = read(data, bit + 38, 16);
      const member = roster.find((item) => item.index === link);
      if (!member || (isSky && read(data, base + 17 + slot * 16, 16) !== link)) {
        warnings.push(`${group}第 ${slot + 1} 个出战位置没有匹配的成员，单独编辑。`);
      } else {
        member.active.push({ group, bit, slot });
      }
    }
  }
  return roster;
}

export function openSave(bytes: Uint8Array, file: string, allowRepair = false): Sample[] | string {
  if (!/\.(sav|dsv)$/i.test(file)) return "请选择 .sav 或 .dsv 存档。";
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  for (const layout of [sky, time]) {
    if (bytes.length < layout.status + 0x100) continue;
    const copies = [0, layout.backup].map((source) => {
      if (
        view.getUint32(source + 0x24, true) !== layout.version ||
        ![...(layout.magic + "\0")].every((char, i) => bytes[source + 4 + i] === char.charCodeAt(0))
      )
        return null;
      return readProgress(bytes, file, layout, source, allowRepair);
    });
    if (copies.every((copy) => copy === null)) continue;
    const valid = copies.filter((item): item is Sample => !!item && typeof item !== "string");
    if (!valid.length)
      return `无法读取存档。主存档：${copies[0] ?? "格式不匹配"}，备份：${copies[1] ?? "格式不匹配"}。`;
    const same = valid.length === 2 && bytes.subarray(0, layout.length).every((v, i) => v === bytes[layout.backup + i]);
    if (view.getUint32(layout.status + 0x28, true) === 0xf1207) {
      const paired = valid.find((copy) => copy.quick);
      if (!paired) return "找不到与迷宫快速存档配套的常规进度。";
      if (!same) {
        paired.rebuild = true;
        paired.warnings.push("已选择与迷宫快速存档配套的常规进度。");
      }
      return [paired];
    }
    if (same) return [valid[0]];
    for (const item of valid) item.rebuild = true;
    if (valid.length === 1) {
      const other = valid[0].source ? "主存档" : "备份";
      valid[0].warnings.push(
        `${other}${copies[valid[0].source ? 0 : 1] ?? "格式不匹配"}，下载时将使用${valid[0].source ? "备份" : "主存档"}恢复两份进度。`,
      );
    }
    return valid;
  }
  return "请选择《时／暗／空之探险队》的日版原版或汉化版存档。";
}

export function storeNickname(data: Uint8Array, layout: Layout, member: Member, name: string) {
  const bit = layout.table * 8 + member.index * layout.stride;
  const starts = [bit + layout.nickname, ...member.active.map((link) => link.bit + layout.activeSize - 80)];
  const encoded = encodeName(name);
  for (const start of starts) encoded.forEach((byte, n) => write(data, start + n * 8, 8, byte));
}

export function partyNames({ data, layout }: Sample, group: number) {
  const start = layout.party * 8 + group * (layout.prefix + 4 * layout.activeSize) + layout.prefix;
  return Array.from({ length: 4 }, (_, slot) => {
    const bit = start + slot * layout.activeSize;
    if (group < 0 || group >= layout.groups.length || !read(data, bit, 1)) return "";
    return decodeName(Uint8Array.from({ length: 10 }, (_, i) => read(data, bit + layout.activeSize - 80 + i * 8, 8)));
  });
}

export function recordBits(data: Uint8Array, bit: number, size: number) {
  const padding = 8 - (size % 8);
  const output = new Uint8Array((size + padding) / 8);
  for (let i = 0; i < size; i += 8) {
    const width = Math.min(8, size - i);
    write(output, padding + i, width, read(data, bit + i, width));
  }
  return output;
}

export function putRecord(data: Uint8Array, bit: number, size: number, record: Uint8Array) {
  const padding = 8 - (size % 8);
  for (let i = 0; i < size; i += 8) {
    const width = Math.min(8, size - i);
    write(data, bit + i, width, read(record, padding + i, width));
  }
}

export function syncMember(data: Uint8Array, before: Uint8Array, layout: Layout, member: Member, replace = false) {
  const bit = layout.table * 8 + member.index * layout.stride;
  const offset = layout.level - 1;
  const activeOffset = layout.activeSize - 544;
  for (const link of member.active) {
    function sync(start: number, target: number, width: number) {
      const value = read(data, bit + start, width);
      if (replace || value !== read(before, bit + start, width)) write(data, link.bit + target, width, value);
    }
    sync(1 + offset, 5, 7);
    sync(8 + offset, 70, 11);
    sync(19 + offset, 12, 8);
    sync(27 + offset, 20, 7);
    sync(49 + offset, 28, 10);
    sync(59 + offset, 91, 10);
    if (
      read(data, link.bit + 81, 10) > read(data, link.bit + 91, 10) &&
      (replace || read(data, bit + 59 + offset, 10) !== read(before, bit + 59 + offset, 10))
    )
      write(data, link.bit + 81, 10, read(data, link.bit + 91, 10));
    for (let i = 0; i < 4; i++) {
      sync(69 + offset + i * 8, 101 + i * 8, 8);
      const move = layout.nickname - 84 + i * 21;
      const target = 157 + i * 29;
      if (
        replace ||
        read(data, bit + move, 1) !== read(before, bit + move, 1) ||
        read(data, bit + move + 4, 10) !== read(before, bit + move + 4, 10)
      ) {
        const id = read(data, bit + move + 4, 10);
        write(data, link.bit + target, 4, read(data, bit + move, 4));
        write(data, link.bit + target + 5, 10, id);
        write(data, link.bit + target + 15, 7, id ? layout.text.pp[id] : 0);
        write(data, link.bit + target + 22, 7, read(data, bit + move + 14, 7));
      } else {
        for (let j = 1; j < 4; j++) sync(move + j, target + j, 1);
        sync(move + 14, target + 22, 7);
      }
    }
    sync(101 + offset, 133, 24);
    for (let i = 0; i < 69; i++) sync(125 + offset + i, 376 + activeOffset + i, 1);
    sync(194 + offset, 445 + activeOffset, 4);
    if (layout === time) {
      sync(204, 299, 10);
      sync(214, 289, 10);
      if (replace || read(before, bit + 204, 10) !== read(data, bit + 204, 10))
        write(data, link.bit + 281, 1, +!!read(data, bit + 204, 10));
    }
    for (let i = 0; i < 80; i += 8) sync(layout.nickname + i, layout.activeSize - 80 + i, 8);
  }
}

export function exportSave(sample: Sample) {
  const { bytes, original, source, rebuild, names, roster } = sample;
  const { layout, quick } = sample;
  const output = bytes.slice();
  if (quick) {
    output.set(quick, layout.quick);
    const view = new DataView(output.buffer, layout.quick, quick.length);
    view.setUint32(0, checksum(view), true);
  }
  if (read(bytes, (layout.status + 36) * 8, 32) === layout.version) {
    const status = new DataView(output.buffer, layout.status, 256);
    status.setUint32(0, checksum(status), true);
  }
  const data = output.subarray(source, source + layout.length);
  data.set(sample.data);
  const page = layout.page + (source ? 256 : 0);
  const extensions = new Map<number, Uint8Array>();
  function shortName(offset: number, slot: number, name: string) {
    const encoded = encodeName(name);
    data.set(encoded.subarray(0, 5), offset);
    if (slot === 0 && layout === time) data[offset + 5] = 0;
    extensions.set(slot, encoded);
  }
  if (names.team !== original.names.team) shortName(layout.team, 0, names.team);
  for (const [slot, name] of Object.entries(sample.friends)) {
    if (name !== original.friends[+slot]) shortName(layout.friends + 5 * +slot, +slot + 1, name);
  }
  if (names.heroOriginal !== original.names.heroOriginal) data.set(encodeName(names.heroOriginal!), 0x13f);
  if (names.partnerOriginal !== original.names.partnerOriginal) data.set(encodeName(names.partnerOriginal!), 0x149);
  if (sample.points !== original.points) write(data, layout.points * 8, 32, sample.points);
  if (sample.time !== original.time) {
    const [hours, minutes, seconds] = sample.time.split(":").map(Number);
    write(data, layout.time, 32, hours * 3600 + minutes * 60 + seconds);
  }
  const view = new DataView(data.buffer, data.byteOffset, data.length);
  view.setUint32(0, checksum(view), true);
  output.set(data, source ? 0 : layout.backup);
  if (rebuild) output.set(bytes.subarray(page, page + 256), layout.page + (source ? 0 : 256));
  for (const base of [layout.page, layout.page + 256]) {
    for (const [slot, encoded] of extensions) {
      const packed = encoded.subarray(6).some(Boolean);
      if (read(output, base * 8, 32) !== nam1) {
        if (!packed) continue;
        output.fill(0, base, base + 256);
        write(output, base * 8, 32, nam1);
      }
      output.set(packed ? encoded : new Uint8Array(10), base + 4 + 10 * slot);
    }
  }
  const saved = openSave(output, sample.file);
  if (typeof saved === "string" || saved.length !== 1 || saved[0].rebuild) return "导出存档的副本校验失败";
  const result = saved[0];
  if (
    result.points !== sample.points ||
    result.time !== sample.time ||
    Object.entries(names).some(([key, name]) => result.names[key as keyof Names] !== fullWidth(name)) ||
    Object.entries(sample.friends).some(([slot, name]) => result.friends[+slot] !== fullWidth(name))
  ) {
    return "导出存档的姓名或基础信息与输入不符";
  }
  for (const [i, member] of roster.entries()) {
    const name = fullWidth(i < 2 ? names[roles[i]] : member.name);
    const after = result.roster[i];
    if (
      after.name !== name ||
      after.level !== member.level ||
      after.moves.some((move, n) => move !== member.moves[n])
    ) {
      return `成员 ${member.index + 1} 的导出数据与输入不符`;
    }
  }
  return output;
}
