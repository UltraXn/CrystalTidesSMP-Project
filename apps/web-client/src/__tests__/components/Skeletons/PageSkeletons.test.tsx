import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/utils/test-utils';
import * as pages from '@/components/Skeletons/PageSkeletons';

const { WikiMainSkeleton, ...routes } = pages;

describe('PageSkeletons', () => {
  it.each(Object.entries(routes))('%s announces the wait and hides its bones', (_name, Page) => {
    const { container } = renderWithProviders(<Page />);

    const regions = screen.getAllByRole('status');
    regions.forEach((region) => expect(region).toHaveTextContent('common.loading'));
    expect(container.querySelector('[aria-hidden="true"] .bg-white\\/8')).toBeInTheDocument();
  });

  it('uses the given label instead of the generic one', () => {
    renderWithProviders(<WikiMainSkeleton isArticle label="Abriendo artículo" />);
    expect(screen.getByRole('status')).toHaveTextContent('Abriendo artículo');
  });
});
