import { pokemonById, spriteById } from "../data/pokemon";
import { itemIcons } from "../data/text";
import type { Member } from "../save/types";

const artwork = { width: 1304, height: 1282 };

function frameStyle(x: number, y: number, width: number, height: number) {
  return {
    backgroundSize: `${(100 * artwork.width) / width}% ${(100 * artwork.height) / height}%`,
    backgroundPosition: `${(100 * x) / (artwork.width - width)}% ${(100 * y) / (artwork.height - height)}%`,
  };
}

export function ItemIcon({ id }: { id: number }) {
  const icon = itemIcons[id];
  if (!icon) return null;
  const index = icon - 1;
  return (
    <span
      className="se-item-icon"
      aria-hidden="true"
      style={{ backgroundPosition: `${-(index % 16) * 16}px ${-Math.floor(index / 16) * 16}px` }}
    />
  );
}

export function PokemonIcon({ sprite }: { sprite: number }) {
  const { x, y, width, height, offsetX, offsetY } = spriteById[sprite];
  const scale = Math.min(1, 28 / Math.max(width, height));
  return (
    <span
      className="se-pokemon-icon"
      aria-hidden="true"
    >
      <span
        className="se-art"
        style={{
          ...frameStyle(x, y, width, height),
          width: width * scale,
          height: height * scale,
          translate: `${offsetX * scale}px ${offsetY * scale}px`,
        }}
      />
    </span>
  );
}

export function Portrait({ id }: { id: number }) {
  const { x, y } = pokemonById[id];
  return (
    <span
      className="se-art se-portrait"
      aria-hidden="true"
      style={frameStyle(x, y, 40, 40)}
    />
  );
}

export function StandingSprite({ member }: { member: Member }) {
  const { x: left, y: top, width, height } = spriteById[member.sprite];
  const [x, y] = member.origin;
  return (
    <span
      className="se-art se-standing"
      aria-hidden="true"
      style={{
        ...frameStyle(left, top, width, height),
        width: `${width / 32}em`,
        height: `${height / 32}em`,
        transform: `translate(${-x / 32}em, ${-y / 32}em)`,
      }}
    />
  );
}
