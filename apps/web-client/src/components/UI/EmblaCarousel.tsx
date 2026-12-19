import React, { useCallback, Suspense, lazy, useState, useRef, useMemo, useEffect } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import createAutoplay from 'embla-carousel-autoplay';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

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

  const [emblaRef, emblaApi] = useEmblaCarousel({ align: 'start', loop: true, ...options }, [
    createAutoplay({ delay: 6000, stopOnInteraction: false }),
  ]);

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
      className="group/carousel relative px-4 md:px-12"
    >
      <div className="cursor-grab overflow-hidden active:cursor-grabbing" ref={emblaRef}>
        <div className="-mx-3 flex md:-mx-5">
          {effectiveSlides.map((donor) => (
            <div
              className="min-w-0 flex-[0_0_100%] px-3 py-6 sm:flex-[0_0_50%] md:px-5 lg:flex-[0_0_33.333%] xl:flex-[0_0_20%]"
              key={donor.stableId}
            >
              <TiltCard className="hover:border-[--accent]/60 group relative flex h-full flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0a0a0a]/85 backdrop-blur-md transition-[border-color,box-shadow] duration-300 hover:shadow-[0_0_40px_rgba(var(--accent-rgb),0.15)]">
                {/* Image Section - Full Bleed */}
                <div
                  className="aspect-3/4 relative w-full overflow-hidden bg-white/5"
                  style={{ transform: 'translateZ(10px)' }}
                >
                  {/* Background Pattern */}
                  <img
                    src="/images/ui/card-bg.webp"
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 size-full object-cover opacity-20 grayscale transition-[transform,opacity,filter] duration-700 group-hover:scale-105 group-hover:opacity-40 group-hover:grayscale-0"
                  />
                  <div
                    aria-hidden="true"
                    className="bg-linear-to-t absolute inset-0 from-[#0a0a0a] to-transparent"
                  />

                  {/* Skin Viewer */}
                  <div className="relative z-10 flex size-full items-end justify-center pb-4">
                    <Suspense
                      fallback={
                        <div className="mb-10 animate-pulse text-xs font-bold text-white/75">
                          {t('common.loading', 'Cargando...')}
                        </div>
                      }
                    >
                      <div className="drop-shadow-[0_5px_10px_rgba(0,0,0,0.5)] filter transition-[transform,filter] duration-300 hover:drop-shadow-[0_5px_20px_rgba(var(--accent-rgb),0.4)] group-hover:scale-105">
                        <SkinViewer skinUrl={donor.image} width={220} height={360} />
                      </div>
                    </Suspense>
                  </div>
                </div>

                {/* Content Section */}
                <div
                  className="flex flex-1 flex-col items-center gap-3 bg-[#0a0a0a]/90 p-4 text-center sm:p-5 md:p-6"
                  style={{ transform: 'translateZ(20px)' }}
                >
                  <div className="w-full text-center">
                    <h3 className="wrap-break-word mb-2 text-center text-sm/tight font-black uppercase tracking-tight text-white transition-colors group-hover:text-[--accent] sm:text-base xl:text-lg">
                      {donor.name}
                    </h3>
                    <div className="flex flex-wrap justify-center gap-1.5 opacity-95">
                      {donor.rank}
                    </div>
                  </div>

                  {/* Divider */}
                  <div
                    aria-hidden="true"
                    className="my-1 h-1 w-8 rounded-full bg-white/15 transition-[background-color,width] duration-500 group-hover:w-16 group-hover:bg-[--accent]"
                  />

                  <p className="line-clamp-3 text-center text-xs/relaxed font-medium italic text-gray-300 sm:text-sm">
                    "{donor.description}"
                  </p>
                </div>
              </TiltCard>
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        className="hover:bg-(--accent) hover:border-(--accent) absolute left-0 top-1/2 z-30 -ml-2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/75 text-white shadow-2xl backdrop-blur-xl transition-[background-color,border-color,color,transform] duration-200 hover:scale-105 hover:text-black active:scale-[0.96] md:-ml-6 md:size-16"
        onClick={scrollPrev}
        aria-label={t('common.prev_slide', 'Diapositiva anterior')}
      >
        <ChevronLeft className="text-xl md:text-2xl" aria-hidden="true" />
      </button>
      <button
        type="button"
        className="hover:bg-(--accent) hover:border-(--accent) absolute right-0 top-1/2 z-30 -mr-2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/75 text-white shadow-2xl backdrop-blur-xl transition-[background-color,border-color,color,transform] duration-200 hover:scale-105 hover:text-black active:scale-[0.96] md:-mr-6 md:size-16"
        onClick={scrollNext}
        aria-label={t('common.next_slide', 'Diapositiva siguiente')}
      >
        <ChevronRight className="text-xl md:text-2xl" aria-hidden="true" />
      </button>
    </div>
  );
};

export default EmblaCarousel;
