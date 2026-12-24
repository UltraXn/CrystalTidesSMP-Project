import React, { useCallback, Suspense, lazy, useState, useRef, useMemo, useEffect } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import createAutoplay from 'embla-carousel-autoplay';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import '../../styles/widgets/donor-carousel.css';

const SkinViewer = lazy(() => import('../Widgets/SkinViewer'));

interface Slide {
  image: string;
  name: string;
  rank: React.ReactNode;
  description: string;
}

interface EmblaCarouselProps {
  slides: Slide[];
  options?: Record<string, unknown>;
  loading?: boolean;
}

const ARROW_CLASS =
  'hover:border-(--accent) hover:text-(--accent) flex size-13 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-(--bg) text-white transition-[border-color,color,transform] duration-200 active:scale-[0.96] xl:absolute xl:top-1/2 xl:-translate-y-1/2';

// 3D Tilt Card Component for Premium Feel
const TiltCard = ({ children, className }: { children: React.ReactNode; className?: string }) => {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    const onMove = (e: MouseEvent) => {
      const rect = card.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;
      const mouseX = e.clientX - rect.left - width / 2;
      const mouseY = e.clientY - rect.top - height / 2;
      const maxRotation = 8;
      const rX = -(mouseY / (height / 2)) * maxRotation;
      const rY = (mouseX / (width / 2)) * maxRotation;
      setTilt({ x: rX, y: rY });
    };

    const onLeave = () => {
      setTilt({ x: 0, y: 0 });
    };

    card.addEventListener('mousemove', onMove);
    card.addEventListener('mouseleave', onLeave);
    return () => {
      card.removeEventListener('mousemove', onMove);
      card.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <div
      ref={cardRef}
      style={{
        transform: `perspective(1000px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
        transition:
          tilt.x === 0 && tilt.y === 0
            ? 'transform 0.5s cubic-bezier(0.25, 1, 0.5, 1)'
            : 'transform 0.05s ease-out',
        transformStyle: 'preserve-3d',
      }}
      className={className}
    >
      <div
        style={{ transform: 'translateZ(15px)', transformStyle: 'preserve-3d' }}
        className="flex h-full flex-col"
      >
        {children}
      </div>
    </div>
  );
};

const EmblaCarousel = (props: Readonly<EmblaCarouselProps>) => {
  const { t } = useTranslation();
  const { slides, options } = props;

  // Duplicate slides if fewer than 10 so Embla has enough slides to loop on wide viewports (5 cards/row)
  const effectiveSlides = useMemo(() => {
    if (!slides || slides.length === 0) return [];
    const source = slides.length < 10 ? [...slides, ...slides] : slides;
    return source.map((donor, repeatIndex) => ({
      ...donor,
      stableId: `donor-${donor.name.replace(/\s+/g, '-').toLowerCase()}-${repeatIndex}`,
    }));
  }, [slides]);

  const [emblaRef, emblaApi] = useEmblaCarousel({ align: 'center', loop: true, ...options }, [
    createAutoplay({ delay: 6000, stopOnInteraction: false }),
  ]);

  // The centred card is the highlighted one, so touch screens get the colour without a hover
  const [activeIndex, setActiveIndex] = useState(0);
  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setActiveIndex(emblaApi.selectedScrollSnap());
    onSelect();
    emblaApi.on('select', onSelect);
    return () => {
      emblaApi.off('select', onSelect);
    };
  }, [emblaApi]);

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={t('donors.carousel_aria', 'Carrusel de donadores')}
      className="donor-carousel relative"
    >
      <div className="-mx-3 cursor-grab overflow-hidden active:cursor-grabbing" ref={emblaRef}>
        <div className="flex">
          {effectiveSlides.map((donor, index) => (
            <div className="w-65 min-w-0 shrink-0 px-3 py-2 xl:w-1/5" key={donor.stableId}>
              <TiltCard
                className={`donor-card flex h-full flex-col overflow-hidden rounded-3xl border ${index === activeIndex ? 'is-active' : ''}`}
              >
                <div className="h-75 relative flex w-full items-end justify-center overflow-hidden pb-3">
                  <img
                    src="/images/ui/card-bg.webp"
                    alt=""
                    aria-hidden="true"
                    className="donor-card-backdrop absolute inset-0 size-full object-cover"
                  />
                  <Suspense
                    fallback={
                      <div className="relative mb-10 animate-pulse text-xs font-semibold text-white/75">
                        {t('common.loading', 'Cargando...')}
                      </div>
                    }
                  >
                    <div className="relative">
                      <SkinViewer skinUrl={donor.image} width={200} height={270} />
                    </div>
                  </Suspense>
                </div>

                <div className="min-h-54 flex flex-1 flex-col items-center gap-2.5 p-5 text-center">
                  <h3 className="wrap-break-word text-xl/tight font-extrabold tracking-tight text-white">
                    {donor.name}
                  </h3>
                  <div className="flex flex-wrap justify-center gap-1.5">{donor.rank}</div>
                  <p className="line-clamp-5 text-sm/relaxed font-medium italic text-gray-200">
                    "{donor.description}"
                  </p>
                </div>
              </TiltCard>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6 flex justify-center gap-4 xl:mt-0">
        <button
          type="button"
          className={`${ARROW_CLASS} xl:-left-6.5 min-[1600px]:-left-19`}
          onClick={scrollPrev}
          aria-label={t('common.prev_slide', 'Diapositiva anterior')}
        >
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`${ARROW_CLASS} xl:-right-6.5 min-[1600px]:-right-19`}
          onClick={scrollNext}
          aria-label={t('common.next_slide', 'Diapositiva siguiente')}
        >
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default EmblaCarousel;
