import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders } from '@/utils/test-utils';
import { ServerHistoryCarousel3D } from '@/components/Home/ServerHistory/ServerHistoryCarousel3D';
import { getServerHistoryStages } from '@/components/Home/ServerHistory/serverHistoryData';

vi.mock('@/components/Home/Minecraft3DAltarCanvas', () => ({
  Minecraft3DAltarCanvas: () => <div data-testid="mock-altar-canvas" />,
}));

vi.mock('@/components/Home/Minecraft3DSkullCanvas', () => ({
  Minecraft3DSkullCanvas: () => <div data-testid="mock-skull-canvas" />,
}));

vi.mock('@/components/Home/Minecraft3DServerRackCanvas', () => ({
  Minecraft3DServerRackCanvas: () => <div data-testid="mock-server-rack-canvas" />,
}));

vi.mock('@/components/Home/Minecraft3DServerRackMiniCanvas', () => ({
  Minecraft3DServerRackMiniCanvas: () => <div data-testid="mock-server-rack-mini-canvas" />,
}));

describe('ServerHistoryCarousel3D', () => {
  const dummyStages = getServerHistoryStages((key: string, def?: string) => def ?? key);

  it('renders all stages in 3D stack and floating navigation chevrons', () => {
    const handleSelect = vi.fn();
    renderWithProviders(
      <ServerHistoryCarousel3D
        stages={dummyStages}
        activeStageId={1}
        onSelectStage={handleSelect}
        showWitherVideo={false}
        setShowWitherVideo={vi.fn()}
        selectedPhotoModal={null}
        setSelectedPhotoModal={vi.fn()}
      />,
    );

    const prevBtn = screen.getAllByRole('button', { name: /etapa anterior/i })[0];
    const nextBtn = screen.getAllByRole('button', { name: /siguiente etapa/i })[0];

    expect(prevBtn).toBeDisabled();
    expect(nextBtn).toBeEnabled();
  });

  it('calls onSelectStage when clicking next button', () => {
    const handleSelect = vi.fn();
    renderWithProviders(
      <ServerHistoryCarousel3D
        stages={dummyStages}
        activeStageId={1}
        onSelectStage={handleSelect}
        showWitherVideo={false}
        setShowWitherVideo={vi.fn()}
        selectedPhotoModal={null}
        setSelectedPhotoModal={vi.fn()}
      />,
    );

    const nextBtn = screen.getAllByRole('button', { name: /siguiente etapa/i })[0];
    fireEvent.click(nextBtn);

    expect(handleSelect).toHaveBeenCalledWith(2);
  });

  it('calls onSelectStage when clicking previous button from stage 2', () => {
    const handleSelect = vi.fn();
    renderWithProviders(
      <ServerHistoryCarousel3D
        stages={dummyStages}
        activeStageId={2}
        onSelectStage={handleSelect}
        showWitherVideo={false}
        setShowWitherVideo={vi.fn()}
        selectedPhotoModal={null}
        setSelectedPhotoModal={vi.fn()}
      />,
    );

    const prevBtn = screen.getAllByRole('button', { name: /etapa anterior/i })[0];
    expect(prevBtn).toBeEnabled();
    fireEvent.click(prevBtn);

    expect(handleSelect).toHaveBeenCalledWith(1);
  });

  it('allows clicking on inactive side card shield to navigate directly', () => {
    const handleSelect = vi.fn();
    renderWithProviders(
      <ServerHistoryCarousel3D
        stages={dummyStages}
        activeStageId={1}
        onSelectStage={handleSelect}
        showWitherVideo={false}
        setShowWitherVideo={vi.fn()}
        selectedPhotoModal={null}
        setSelectedPhotoModal={vi.fn()}
      />,
    );

    // Inactive Stage 2 shield button
    const stage2Shields = screen.getAllByRole('button', {
      name: new RegExp(dummyStages[1].stageName, 'i'),
    });
    fireEvent.click(stage2Shields[0]);

    expect(handleSelect).toHaveBeenCalledWith(2);
  });
});
