import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GachaCabinet from '@/components/Gacha/GachaCabinet';

const renderer = vi.hoisted(() => ({ dispose: vi.fn(), fails: false }));

vi.mock('three', async (importActual) => ({
  ...(await importActual<typeof import('three')>()),
  WebGLRenderer: class {
    domElement = document.createElement('canvas');
    setSize = vi.fn();
    setPixelRatio = vi.fn();
    render = vi.fn();
    dispose = renderer.dispose;
    constructor() {
      if (renderer.fails) throw new Error('No WebGL');
    }
  },
}));

vi.mock('three/addons/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class {
    loadAsync = () => new Promise(() => {});
  },
}));

describe('GachaCabinet', () => {
  let notify: (entries: Array<{ isIntersecting: boolean }>) => void = () => {};

  beforeEach(() => {
    renderer.fails = false;
    renderer.dispose.mockClear();
    vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(1);
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: typeof notify) {
          notify = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('stops drawing offscreen and resumes when visible', () => {
    render(<GachaCabinet level={0} />);
    vi.mocked(window.requestAnimationFrame).mockClear();
    vi.mocked(window.cancelAnimationFrame).mockClear();

    notify([{ isIntersecting: false }]);
    expect(window.cancelAnimationFrame).toHaveBeenCalledWith(1);
    expect(window.requestAnimationFrame).not.toHaveBeenCalled();

    notify([{ isIntersecting: true }]);
    expect(window.requestAnimationFrame).toHaveBeenCalledTimes(1);
  });

  it('releases the renderer and its canvas on unmount', () => {
    const { container, unmount } = render(<GachaCabinet level={0} />);
    expect(container.querySelector('canvas')).toBeInTheDocument();
    unmount();
    expect(renderer.dispose).toHaveBeenCalled();
    expect(container.querySelector('canvas')).not.toBeInTheDocument();
  });

  it('leaves the page working without WebGL', () => {
    renderer.fails = true;
    const { container } = render(<GachaCabinet level={0} />);
    expect(container.querySelector('canvas')).not.toBeInTheDocument();
  });
});
