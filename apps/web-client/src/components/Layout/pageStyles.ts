/** Shared look of the inner pages (version A): width, buttons, links and fields. */
const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)';

const ACTION = `inline-flex min-h-12 cursor-pointer items-center justify-center gap-2.5 rounded-xl px-6 py-3 text-[15px] font-semibold no-underline transition-[background-color,border-color,filter,transform] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;

export const PAGE_WIDTH = 'mx-auto w-full max-w-360 px-4 sm:px-8 xl:px-30';

/** Narrow column for context, wide column for the content. */
export const ASIDE_GRID = 'grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-12';

export const ACTION_PRIMARY = `${ACTION} bg-(--accent) text-black hover:brightness-110`;
export const ACTION_OUTLINE = `${ACTION} border border-white/20 text-white hover:border-white/40 hover:bg-white/5`;

export const TEXT_LINK = `inline-flex min-h-11 cursor-pointer items-center gap-2 text-[15px] font-semibold text-white underline decoration-white/50 underline-offset-8 transition-colors hover:text-(--accent) hover:decoration-(--accent) rounded-sm ${FOCUS}`;

export const EYEBROW = 'text-xs font-semibold uppercase tracking-[0.08em]';

export const FIELD = `min-h-13 w-full rounded-xl border border-white/20 bg-[#0b101c] px-4 py-3 text-base text-white placeholder:text-gray-400 transition-colors focus:border-(--accent) disabled:opacity-60 user-invalid:border-red-400 ${FOCUS}`;

export const NOTICE = 'rounded-2xl border bg-[#0b101c] px-5 py-4 sm:px-6 sm:py-5';
