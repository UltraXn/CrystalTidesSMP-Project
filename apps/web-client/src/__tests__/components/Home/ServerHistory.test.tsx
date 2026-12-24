import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/utils/test-utils';
import ServerHistory from '@/components/Home/ServerHistory';

vi.mock('@/components/Home/Minecraft3DAltarCanvas', () => ({
  Minecraft3DAltarCanvas: ({ stageId }: { stageId: number }) => (
    <div data-testid={`altar-${stageId}`} />
  ),
}));

vi.mock('@/components/Home/Minecraft3DSkullCanvas', () => ({
  Minecraft3DSkullCanvas: () => <div data-testid="skull" />,
}));

vi.mock('@/components/Home/Minecraft3DServerRackCanvas', () => ({
  Minecraft3DServerRackCanvas: () => <div data-testid="server-rack" />,
}));

vi.mock('@/components/Home/Minecraft3DServerRackMiniCanvas', () => ({
  Minecraft3DServerRackMiniCanvas: () => <div data-testid="server-rack-mini" />,
}));

const STEP = 1000;
const HEIGHT = STEP * 4;

/** Places the section as if the page had been scrolled `offset` pixels into it. */
function scrollInto(offset: number) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, -offset, 1280, HEIGHT),
  );
  act(() => {
    window.dispatchEvent(new Event('scroll'));
  });
}

const timelineButtons = () => within(screen.getByRole('navigation')).getAllByRole('button');

const currentStage = () =>
  timelineButtons().findIndex((button) => button.hasAttribute('aria-current'));

describe('ServerHistory', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the four stages with their year and starts on the first one', () => {
    renderWithProviders(<ServerHistory />);

    expect(
      screen.getByRole('heading', { level: 2, name: /Historia de CrystalTides SMP/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(4);
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(4);
    expect(currentStage()).toBe(0);
  });

  it('changes the active stage with the scroll and keeps the last one at the end', () => {
    renderWithProviders(<ServerHistory />);

    scrollInto(STEP * 2);
    expect(currentStage()).toBe(2);

    scrollInto(HEIGHT * 2);
    expect(currentStage()).toBe(3);

    scrollInto(-STEP * 2);
    expect(currentStage()).toBe(0);
  });

  it('shows the 3D model of the stages next to the active one', () => {
    renderWithProviders(<ServerHistory />);

    scrollInto(0);
    expect(screen.getByTestId('altar-2')).toBeInTheDocument();
    expect(screen.queryByTestId('server-rack')).not.toBeInTheDocument();

    scrollInto(STEP * 3);
    expect(screen.getByTestId('altar-3')).toBeInTheDocument();
    expect(screen.getByTestId('server-rack')).toBeInTheDocument();
  });

  it('scrolls to the chosen year', () => {
    renderWithProviders(<ServerHistory />);
    scrollInto(0);

    fireEvent.click(timelineButtons()[2]);

    expect(window.scrollTo).toHaveBeenCalledWith({ top: STEP * 2 + 1, behavior: 'smooth' });
  });

  it('opens the detail of a stage', async () => {
    renderWithProviders(<ServerHistory />);
    scrollInto(STEP);

    const panel = screen.getAllByRole('article')[1];
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(within(panel).getByRole('button'));

    const dialog = await screen.findByRole('dialog', { name: /Creación del staff/ });
    const member = within(dialog).getByRole('button', { name: /Xurlito/ });
    fireEvent.click(member);
    expect(member).toHaveAttribute('aria-pressed', 'true');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
