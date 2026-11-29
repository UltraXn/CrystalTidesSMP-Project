import { useTranslation } from 'react-i18next';
import { TwitterIcon, TwitchIcon } from '../UI/BrandIcons';

export default function SocialSidebar() {
  const { t } = useTranslation();

  return (
    <nav
      aria-label={t('navbar.aria_social', 'Redes sociales')}
      className="fixed left-6 top-1/2 z-40 hidden -translate-y-1/2 flex-col gap-4 lg:flex"
    >
      <a
        href="https://x.com/KilluBysmali"
        target="_blank"
        rel="noopener noreferrer"
        className="ease-[cubic-bezier(0.16,1,0.3,1)] group relative flex size-12 transform-gpu cursor-pointer items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-gray-300 shadow-lg backdrop-blur-md transition-[transform,color,background-color,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:scale-[1.06] hover:border-white/35 hover:bg-white/15 hover:text-white hover:shadow-xl hover:shadow-cyan-500/15 active:scale-[0.96] active:duration-150"
        aria-label="Twitter"
      >
        <TwitterIcon size={20} aria-hidden="true" />
        <span className="duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none absolute left-full ml-4 -translate-x-2 whitespace-nowrap rounded-lg bg-white px-3 py-1 text-[10px] font-black uppercase tracking-widest text-black opacity-0 shadow-xl transition-[opacity,transform] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
          Twitter
        </span>
      </a>

      <a
        href="https://discord.com/invite/TDmwYNnvyT"
        target="_blank"
        rel="noopener noreferrer"
        className="ease-[cubic-bezier(0.16,1,0.3,1)] group relative flex size-12 transform-gpu cursor-pointer items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-gray-300 shadow-lg backdrop-blur-md transition-[transform,color,background-color,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:scale-[1.06] hover:border-[#5865F2]/50 hover:bg-white/15 hover:text-[#818cf8] hover:shadow-xl hover:shadow-[#5865F2]/25 active:scale-[0.96] active:duration-150"
        aria-label="Discord"
      >
        <svg
          stroke="currentColor"
          fill="currentColor"
          strokeWidth="0"
          viewBox="0 0 640 512"
          height="20"
          width="20"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path d="M524.531,69.836a1.5,1.5,0,0,0-.764-.7A485.065,485.065,0,0,0,404.081,32.03a1.816,1.816,0,0,0-1.923.91,337.461,337.461,0,0,0-14.9,30.6,447.848,447.848,0,0,0-134.426,0,309.541,309.541,0,0,0-15.135-30.6,1.89,1.89,0,0,0-1.924-.91A483.689,483.689,0,0,0,116.085,69.137a1.712,1.712,0,0,0-.788.676C39.068,183.651,18.186,294.69,28.43,404.354a2.016,2.016,0,0,0,.765,1.375A487.666,487.666,0,0,0,176.02,479.918a1.9,1.9,0,0,0,2.063-.676A348.2,348.2,0,0,0,208.12,430.4a1.86,1.86,0,0,0-1.019-2.588,321.173,321.173,0,0,1-45.868-21.853,1.885,1.885,0,0,1-.185-3.126c3.082-2.309,6.166-4.711,9.109-7.137a1.819,1.819,0,0,1,1.9-.256c96.229,43.917,200.41,43.917,295.5,0a1.812,1.812,0,0,1,1.924.233c2.944,2.426,6.027,4.851,9.132,7.16a1.884,1.884,0,0,1-.162,3.126,301.407,301.407,0,0,1-45.89,21.83,1.875,1.875,0,0,0-1,2.611,391.055,391.055,0,0,0,30.014,48.815,1.864,1.864,0,0,0,2.063.7A486.048,486.048,0,0,0,610.7,405.729a1.882,1.882,0,0,0,.765-1.352C623.729,277.594,590.8,167.234,524.531,69.836ZM222.491,337.58c-28.972,0-52.844-26.587-52.844-59.239S193.056,219.1,222.491,219.1c29.665,0,53.306,26.82,52.843,59.239C275.334,310.993,251.924,337.58,222.491,337.58Zm195.38,0c-28.971,0-52.843-26.587-52.843-59.239S388.437,219.1,417.871,219.1c29.667,0,53.307,26.82,52.844,59.239C470.715,310.993,447.538,337.58,417.871,337.58Z"></path>
        </svg>
        <span className="duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none absolute left-full ml-4 -translate-x-2 whitespace-nowrap rounded-lg bg-white px-3 py-1 text-[10px] font-black uppercase tracking-widest text-black opacity-0 shadow-xl transition-[opacity,transform] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
          Discord
        </span>
      </a>

      <a
        href="https://www.twitch.tv/killubysmalivt"
        target="_blank"
        rel="noopener noreferrer"
        className="ease-[cubic-bezier(0.16,1,0.3,1)] group relative flex size-12 transform-gpu cursor-pointer items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-gray-300 shadow-lg backdrop-blur-md transition-[transform,color,background-color,border-color,box-shadow] duration-300 hover:-translate-y-1 hover:scale-[1.06] hover:border-[#9146FF]/50 hover:bg-white/15 hover:text-[#c084fc] hover:shadow-xl hover:shadow-[#9146FF]/25 active:scale-[0.96] active:duration-150"
        aria-label="Twitch"
      >
        <TwitchIcon size={20} aria-hidden="true" />
        <span className="duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none absolute left-full ml-4 -translate-x-2 whitespace-nowrap rounded-lg bg-white px-3 py-1 text-[10px] font-black uppercase tracking-widest text-black opacity-0 shadow-xl transition-[opacity,transform] group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
          Twitch
        </span>
      </a>
    </nav>
  );
}
