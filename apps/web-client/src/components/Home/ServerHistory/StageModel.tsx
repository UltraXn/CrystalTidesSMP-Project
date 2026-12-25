import { Minecraft3DAltarCanvas } from '../Minecraft3DAltarCanvas';
import { Minecraft3DServerRackCanvas } from '../Minecraft3DServerRackCanvas';
import { TwitchIcon } from './StageSharedComponents';

const GLOW_COLORS: Record<number, string> = {
  1: '#9146ff',
  2: '#89d9d1',
  3: '#ef4444',
  4: '#00e5ff',
};

/** The beacon beam goes past the canvas: without the fade it ends in a hard cut. */
const BEAM_FADE_CLASS = 'mask-t-from-75% mask-t-to-100%';

interface AltarState {
  hoveredMember?: string | null;
  linkedMembers?: string[];
}

function Model({
  stageId,
  color,
  hoveredMember,
  linkedMembers,
}: Readonly<{ stageId: number; color: string } & AltarState>) {
  if (stageId === 1) return <TwitchIcon className="size-2/5 text-[#9146ff]" />;
  if (stageId === 4) {
    // The rack model floats above the centre of its own canvas
    return (
      <div className="size-full translate-x-[4%] translate-y-[14%]">
        <Minecraft3DServerRackCanvas accentColor={color} sway />
      </div>
    );
  }
  return (
    <Minecraft3DAltarCanvas
      stageId={stageId}
      accentColor={color}
      hoveredMember={hoveredMember}
      linkedMembersList={linkedMembers}
    />
  );
}

/** 3D model of a stage over a halo that separates it from the screenshot behind. */
export function StageModel({ stageId, ...altar }: Readonly<{ stageId: number } & AltarState>) {
  const color = GLOW_COLORS[stageId];
  return (
    <div className="relative flex size-full items-center justify-center">
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(closest-side, ${color}73, ${color}26 45%, transparent)`,
        }}
      />
      <div
        className={`relative flex size-full items-center justify-center brightness-125 ${stageId === 2 ? BEAM_FADE_CLASS : ''}`}
      >
        <Model stageId={stageId} color={color} {...altar} />
      </div>
    </div>
  );
}
