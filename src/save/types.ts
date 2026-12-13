export type Edition = "eos" | "eot" | "eod";
export type NameKey = "team" | "hero" | "partner" | "heroOriginal" | "partnerOriginal";
export type Role = "hero" | "partner";
export type OriginalKey = "heroOriginal" | "partnerOriginal";
export type Names = Record<"team" | Role, string> & Partial<Record<OriginalKey, string>>;
export type NumberEntries = Record<string, { text: string; invalid: boolean } | null>;

export interface Member {
  index: number;
  id: number;
  species: string;
  japanese: string;
  dex: number;
  portrait: number;
  sprite: number;
  origin: number[];
  spriteTop: number;
  gender: string;
  place: string;
  name: string;
  level: number;
  moves: number[];
  active: { group: string; bit: number; slot: number }[];
}

export interface Progress {
  names: Names;
  time: string;
  points: number;
  roster: Member[];
  friends: Record<number, string>;
}

export interface Sample extends Progress {
  edition: Edition;
  file: string;
  title: string;
  original: Progress;
  bytes: Uint8Array;
  data: Uint8Array;
  quick: Uint8Array | null;
  layout: import("./save").Layout;
  source: number;
  rebuild: boolean;
  warnings: string[];
  ranks: { name: string; points: number }[];
}
