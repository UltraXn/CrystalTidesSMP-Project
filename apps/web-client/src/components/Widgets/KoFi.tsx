import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { useTranslation } from 'react-i18next';

declare global {
    interface Window {
        kofiwidget2: {
            init: (text: string, color: string, id: string) => void;
            draw: () => void;
        };
    }
}

interface KoFiWidgetProps {
    kofiId?: string;
    color?: string;
    text?: string;
}

const KoFiWidget = ({
    kofiId = "G2G03Y8FL",
    color = "#0C5952",
    text = "¡Dona por Ko-Fi!"
}: KoFiWidgetProps) => {
    useEffect(() => {
        // Load the Ko-Fi script
        const scriptId = 'kofi-widget-script';
        if (document.getElementById(scriptId)) return;

        const script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://storage.ko-fi.com/cdn/widget/Widget_2.js';
        script.async = true;

        script.onload = () => {
            if (window.kofiwidget2) {
                window.kofiwidget2.init(text, color, kofiId);
                window.kofiwidget2.draw();
            }
        };

        document.body.appendChild(script);

        return () => {
            // Widget cleanup is manual as noted before
        };
    }, [kofiId, color, text]);

    return null;
};

interface KoFiButtonProps {
    kofiId?: string;
    text?: string;
}

const KoFiButton = ({ kofiId = "G2G03Y8FL", text }: KoFiButtonProps) => {
    const { t } = useTranslation();
    const label = text ?? t('hero.kofi_btn', '¡Dona por Ko-Fi!');
    const iconRef = useRef<HTMLImageElement>(null);
    const animationRef = useRef<gsap.core.Tween | null>(null);

    const handleMouseEnter = () => {
        if (animationRef.current) animationRef.current.kill();

        animationRef.current = gsap.to(iconRef.current, {
            y: -10,
            duration: 0.2,
            ease: 'power2.out',
            yoyo: true,
            repeat: 3
        });
    };

    const handleMouseLeave = () => {
        if (animationRef.current) animationRef.current.kill();
        
        gsap.to(iconRef.current, {
            y: 0,
            duration: 0.2,
            ease: 'power2.out'
        });
    };

    return (
        <a
            href={`https://ko-fi.com/${kofiId}`}
            target="_blank"
            rel="noopener noreferrer"
            className='bg-(--accent) shadow-(--accent)/20 btn-donate-hero mt-6 flex min-h-11 items-center gap-2 rounded-xl px-6 py-2 font-black uppercase tracking-widest text-black shadow-lg transition-[transform,background-color,color,border-color,box-shadow] hover:scale-[1.03] active:scale-[0.96]'
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            style={{
                overflow: 'visible' // Ensure jump doesn't get clipped
            }}
        >
            <img
                ref={iconRef}
                src="https://storage.ko-fi.com/cdn/cup-border.png"
                alt=""
                aria-hidden="true"
                style={{ height: '20px', width: 'auto', display: 'block' }}
            />
            <span>{label}</span>
        </a>
    );
}

export { KoFiWidget, KoFiButton };
