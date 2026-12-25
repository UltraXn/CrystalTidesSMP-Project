import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ConnectionCards, { ConnectionCardsProps } from '@/components/Account/ConnectionCards';
import { exchangeMicrosoftAuthCode, startMicrosoftSignIn } from '@/services/microsoftAuthWeb';
import { renderWithProviders } from '@/utils/test-utils';

const features = vi.hoisted(() => ({ minecraftLink: true, microsoftLink: true }));
vi.mock('@/config/features', () => ({ FEATURES: features }));

vi.mock('@/services/microsoftAuthWeb', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/microsoftAuthWeb')>()),
  startMicrosoftSignIn: vi.fn(),
  exchangeMicrosoftAuthCode: vi.fn(),
}));

const defaultProps: ConnectionCardsProps = {
  isLinked: false,
  mcUsername: undefined,
  statsDataUsername: undefined,
  linkCode: null,
  linkLoading: false,
  onGenerateCode: vi.fn(),
  onLinkProvider: vi.fn(),
  onUnlinkProvider: vi.fn(),
  onUnlinkMinecraft: vi.fn(),
  onUnlinkDiscord: vi.fn(),
};

const microsoftButton = () =>
  screen.queryByRole('button', {
    name: /vincular premium \(microsoft\)|account\.connections\.ms_link_premium/i,
  });

beforeEach(() => {
  Object.assign(features, { minecraftLink: true, microsoftLink: true });
});

describe('ConnectionCards', () => {
  it('renders unlinked Minecraft card with Microsoft link button', () => {
    renderWithProviders(<ConnectionCards {...defaultProps} />);

    expect(screen.getByText('Minecraft')).toBeInTheDocument();
    expect(microsoftButton()).toBeInTheDocument();
  });

  it('renders linked Minecraft account state with username and unlink button', async () => {
    const handleUnlink = vi.fn();
    const user = userEvent.setup();

    renderWithProviders(
      <ConnectionCards
        {...defaultProps}
        isLinked={true}
        mcUsername="Notch"
        onUnlinkMinecraft={handleUnlink}
      />,
    );

    expect(screen.getByText('Notch')).toBeInTheDocument();
    const unlinkBtn = screen.getByRole('button', { name: /desvincular|unlink/i });
    expect(unlinkBtn).toBeInTheDocument();

    await user.click(unlinkBtn);
    expect(handleUnlink).toHaveBeenCalled();
  });
});

describe('while linking is not ready', () => {
  const actions = () => screen.queryAllByText('coming_soon.badge').map((b) => b.parentElement);

  it('says so instead of offering what would fail, and keeps Discord and Twitch', () => {
    Object.assign(features, { minecraftLink: false, microsoftLink: false });
    renderWithProviders(<ConnectionCards {...defaultProps} />);

    expect(actions().map((action) => action?.textContent)).toEqual([
      'coming_soon.link_microsoftcoming_soon.badge',
      'coming_soon.link_server_codecoming_soon.badge',
      'coming_soon.link_bot_codecoming_soon.badge',
    ]);
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'account.connections.connect_discord',
      'account.connections.connect_twitch',
    ]);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('keeps showing a linked account, without the button that unlinks it', () => {
    Object.assign(features, { minecraftLink: false, microsoftLink: false });
    renderWithProviders(<ConnectionCards {...defaultProps} isLinked mcUsername="Notch" />);

    expect(screen.getByText('Notch')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /unlink/i })).not.toBeInTheDocument();
  });

  it.each([
    ['codes', { minecraftLink: true, microsoftLink: false }, 'coming_soon.link_microsoft'],
    ['Microsoft', { minecraftLink: false, microsoftLink: true }, 'coming_soon.link_server_code'],
  ])('can be turned on only for %s', (_case, ready, pending) => {
    Object.assign(features, ready);
    renderWithProviders(<ConnectionCards {...defaultProps} />);

    expect(screen.getByText(pending)).toBeInTheDocument();
    expect(Boolean(microsoftButton())).toBe(ready.microsoftLink);
    expect(Boolean(screen.queryByText(/No-Premium/))).toBe(ready.minecraftLink);
  });
});

describe('linking with Microsoft', () => {
  const popup = { closed: false } as Window;
  const onLinkMicrosoft = vi.fn();

  const answer = (data: object, origin = window.location.origin) =>
    act(async () => {
      window.dispatchEvent(new MessageEvent('message', { origin, data }));
    });

  const start = async () => {
    renderWithProviders(<ConnectionCards {...defaultProps} onLinkMicrosoft={onLinkMicrosoft} />);
    await userEvent.click(microsoftButton()!);
  };

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    onLinkMicrosoft.mockReset();
    vi.mocked(exchangeMicrosoftAuthCode).mockReset().mockResolvedValue(undefined);
    vi.mocked(startMicrosoftSignIn)
      .mockReset()
      .mockResolvedValue({ popup, state: 'ours', codeVerifier: 'proof' });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redeems the code with the proof of the attempt, only once', async () => {
    await start();
    await answer({ type: 'MS_AUTH_CODE', code: 'M.C5', state: 'ours' });
    await answer({ type: 'MS_AUTH_CODE', code: 'M.C5', state: 'ours' });

    expect(vi.mocked(exchangeMicrosoftAuthCode).mock.calls).toEqual([['M.C5', 'proof']]);
    expect(onLinkMicrosoft).toHaveBeenCalledOnce();
    expect(microsoftButton()).toBeEnabled();
  });

  it('ignores the code of another site or another attempt', async () => {
    await start();
    await answer({ type: 'MS_AUTH_CODE', code: 'M.C5', state: 'ours' }, 'https://evil.example');
    await answer({ type: 'MS_AUTH_CODE', code: 'M.C5', state: 'theirs' });
    await answer({ type: 'MS_AUTH_CODE', code: 'M.C5' });

    expect(exchangeMicrosoftAuthCode).not.toHaveBeenCalled();
  });

  it('says that Microsoft refused, and lets the player try again', async () => {
    await start();
    await answer({ type: 'MS_AUTH_ERROR', error: 'access_denied', state: 'ours' });

    expect(screen.getByRole('alert')).toHaveTextContent('account.connections.ms_refused');
    expect(microsoftButton()).toBeEnabled();
  });

  it('says that the browser blocked the window', async () => {
    vi.mocked(startMicrosoftSignIn).mockResolvedValue(null);
    await start();

    expect(screen.getByRole('alert')).toHaveTextContent('account.connections.ms_popup_blocked');
    expect(microsoftButton()).toBeEnabled();
  });

  it('does not celebrate a link the API could not store', async () => {
    vi.mocked(exchangeMicrosoftAuthCode).mockRejectedValue(new Error('Sin conexión'));
    await start();
    await answer({ type: 'MS_AUTH_CODE', code: 'M.C5', state: 'ours' });

    expect(screen.getByRole('alert')).toHaveTextContent('Sin conexión');
    expect(onLinkMicrosoft).not.toHaveBeenCalled();
  });
});
