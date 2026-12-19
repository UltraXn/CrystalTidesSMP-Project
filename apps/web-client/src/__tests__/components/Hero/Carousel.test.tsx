import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import useEmblaCarousel from "embla-carousel-react";
import createAutoplay from "embla-carousel-autoplay";
import HeroBackgroundCarousel from "@/components/Hero/Carousel";
import { renderWithProviders } from "@/utils/test-utils";

vi.mock("embla-carousel-react", () => ({
  default: vi.fn(() => [vi.fn(), {}]),
}));

vi.mock("embla-carousel-autoplay", () => ({
  default: vi.fn(() => ({ name: "autoplay" })),
}));

vi.mock("embla-carousel-fade", () => ({
  default: vi.fn(() => ({ name: "fade" })),
}));

describe("HeroBackgroundCarousel", () => {
  const mockCustomSlides = [
    {
      image: "https://example.com/slide1.webp",
      title: "Epic World",
      text: "Join the ultimate SMP adventure.",
      buttonText: "Play Now",
      link: "/play",
    },
  ];

  it("renders custom slides with title, description text, and action button", () => {
    renderWithProviders(<HeroBackgroundCarousel slides={mockCustomSlides} />);

    expect(screen.getByText("Epic World")).toBeInTheDocument();
    expect(
      screen.getByText("Join the ultimate SMP adventure.")
    ).toBeInTheDocument();

    const linkBtn = screen.getByRole("link", { name: "Play Now" });
    expect(linkBtn).toBeInTheDocument();
    expect(linkBtn).toHaveAttribute("href", "/play");
  });

  it("renders default background carousel images when no slides are provided", () => {
    const { container } = renderWithProviders(<HeroBackgroundCarousel />);

    const images = container.querySelectorAll("img");
    expect(images.length).toBeGreaterThan(0);
    expect(images[0]).toHaveAttribute("src", "/images/backgrounds/hero-bg-1.webp");
  });

  it("keeps autoplay and loop active even under prefers-reduced-motion: reduce", () => {
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });

    try {
      vi.mocked(createAutoplay).mockClear();
      vi.mocked(useEmblaCarousel).mockClear();

      const { container } = renderWithProviders(<HeroBackgroundCarousel />);
      expect(createAutoplay).toHaveBeenCalled();
      expect(useEmblaCarousel).toHaveBeenCalledWith(
        expect.objectContaining({ loop: true }),
        expect.any(Array),
      );
      const img = container.querySelector("img");
      expect(img).not.toHaveClass("motion-reduce:animate-none");
    } finally {
      Object.defineProperty(window, "matchMedia", {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });
});
