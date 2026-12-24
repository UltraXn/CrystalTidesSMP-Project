interface StageScene {
  /** Short year for the headline and the timeline. */
  year: string;
  image: string;
}

/** Full-screen backdrop of each stage, by stage id. */
export const STAGE_SCENES: Record<number, StageScene> = {
  1: { year: '2022', image: '/images/backgrounds/hero-bg-5.webp' },
  2: { year: '2023', image: '/images/memories/memory_4.webp' },
  3: { year: '2024', image: '/images/memories/memory_1.jfif' },
  4: { year: '2025–26', image: '/images/backgrounds/hero-bg-2.webp' },
};
