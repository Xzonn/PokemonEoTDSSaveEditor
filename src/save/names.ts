import type { NameKey } from "./types";

export const roles = ["hero", "partner"] as const;
export const originalFor = {
  hero: "heroOriginal",
  partner: "partnerOriginal",
} as const;
export const labels: Record<NameKey, string> = {
  team: "队伍名",
  hero: "主角",
  partner: "搭档",
  heroOriginal: "主角首次起名",
  partnerOriginal: "搭档首次起名",
};
const native =
  "␀－　！＃＄％＆（）＊．／：；？＠＿「」『』＋＜＝＞・‥♀♂０１２３４５６７８９ａＡｂＢｃＣｄＤｅＥｆＦｇＧｈＨｉＩｊＪｋＫｌＬｍＭｎＮｏＯｐＰｑＱｒＲｓＳｔＴｕＵｖＶｗＷｘＸｙＹｚＺぁァあアぃィいイぅゥうウヴぇェえエぉォおオヵかカがガきキぎギくクぐグヶけケげゲこコごゴさサざザしシじジすスずズせセぜゼそソぞゾたタだダちチぢヂっッつツづヅてテでデとトどドなナにニぬヌねネのノはハばバぱパひヒびビぴピふフぶブぷプへヘべベぺペほホぼボぽポまマみミむムめメもモゃャやヤゅュゆユょョよヨらラりリるルれレろロわワをヲんンー";

const codes = new Map<string, number>();
const hanzi = new Map<number, string>();
const gb2312 = new TextDecoder("gb2312", { fatal: true });
const reserved = new Set([0x00, 0x0a, 0x0d, 0x7e]);
let code = 0xa201;
for (let high = 0xb0; high <= 0xf7; high++) {
  // GB 2312 一级汉字止于 D7F9，二级汉字从 D8A1 开始。
  const end = high === 0xd7 ? 0xf9 : 0xfe;
  for (let low = 0xa1; low <= end; low++) {
    const char = gb2312.decode(Uint8Array.of(high, low));
    while (reserved.has(code & 0xff)) code++;
    codes.set(char, code);
    hanzi.set(code, char);
    code++;
  }
}

export function fullWidth(name: string) {
  return name
    .replace(/[!-~]/g, (char) => {
      const wide = String.fromCharCode(char.charCodeAt(0) + 0xfee0);
      return native.includes(wide) ? wide : char;
    })
    .replaceAll(" ", "　");
}

export function problem(name: string) {
  const chars = [...fullWidth(name)];
  if (!name.trim()) return "请输入名字";
  if (chars.length > 5) return "最多可以输入 5 个字符";
  const index = chars.findIndex((char) => native.indexOf(char) <= 0 && !codes.has(char));
  return index === -1 ? "" : `第 ${index + 1} 个字符“${chars[index]}”无法使用`;
}

export function encodeName(name: string) {
  const bytes = new Uint8Array(10);
  let high = 0;
  for (const [index, char] of [...fullWidth(name)].entries()) {
    const code = codes.get(char) ?? native.indexOf(char);
    bytes[index] = code;
    if (code > 255) high |= ((code >> 8) - 0x80) << (6 * index);
  }
  new DataView(bytes.buffer).setUint32(6, high, true);
  return bytes;
}

export function decodeName(bytes: Uint8Array) {
  const high = bytes.length === 10 && !bytes[5] ? new DataView(bytes.buffer, bytes.byteOffset).getUint32(6, true) : 0;
  let packed = high > 0 && high < 0x40000000;
  let plain = "",
    chinese = "";
  for (let i = 0; i < 5; i++) {
    const low = bytes[i];
    const part = (high >> (6 * i)) & 63;
    if (!low || plain.length !== i) {
      if (low || part) packed = false;
      continue;
    }
    plain += native[low];
    const char = part ? hanzi.get(((part + 0x80) << 8) | low) : native[low];
    if (!char) packed = false;
    else chinese += char;
  }
  return packed ? chinese : plain;
}

export function displayName(name: string, japanese: boolean) {
  if (problem(name)) return "……";
  const bytes = encodeName(name);
  return decodeName(japanese ? bytes.subarray(0, 5) : bytes);
}
