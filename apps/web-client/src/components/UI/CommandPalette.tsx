import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, m } from 'framer-motion';

const MotionDialog = m.dialog;
import {
  CornerDownLeft,
  Search,
  Home,
  User,
  Users,
  Map,
  Settings,
  Shield,
  HelpCircle,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { isStaff } from '../../utils/roleUtils';
import { EYEBROW } from '../Layout/pageStyles';

interface CommandPaletteProps {
  forceOpen?: boolean;
}

interface ActionItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  action: () => void;
}

interface ActionSection {
  section: string;
  items: ActionItem[];
}

function DiscordIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" width="1em" height="1em">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.125-.094.249-.192.37-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.37.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

interface CommandPaletteListProps {
  items: ActionItem[];
  selectedIndex: number;
  setSelectedIndex: (index: number) => void;
  onSelect: (item: ActionItem) => void;
  emptyText: string;
}

function CommandPaletteList({
  items,
  selectedIndex,
  setSelectedIndex,
  onSelect,
  emptyText,
}: Readonly<CommandPaletteListProps>) {
  if (items.length === 0) {
    return <div className="px-6 py-10 text-center text-gray-300">{emptyText}</div>;
  }

  return (
    <div className="max-h-105 overflow-y-auto overscroll-contain p-2">
      {items.map((item, index) => {
        const isSelected = index === selectedIndex;
        return (
          <button
            type="button"
            key={item.id}
            onMouseEnter={() => setSelectedIndex(index)}
            onFocus={() => setSelectedIndex(index)}
            onClick={() => onSelect(item)}
            className={`focus-visible:outline-(--accent) min-h-13 flex w-full cursor-pointer items-center gap-4 rounded-xl px-4 text-left text-base transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 ${
              isSelected ? 'bg-(--accent)/20 text-(--accent)' : 'text-white'
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-5 text-xs tabular-nums ${isSelected ? '' : 'text-gray-400'}`}
            >
              {String(index + 1).padStart(2, '0')}
            </span>
            <span aria-hidden="true" className="inline-flex text-xl [&_svg]:size-5">
              {item.icon}
            </span>
            <span className="font-medium">{item.label}</span>
            {isSelected && (
              <span className="ml-auto inline-flex items-center gap-2 text-[13px] font-medium">
                <CornerDownLeft className="size-4" aria-hidden="true" /> Enter
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function CommandPaletteFooter({ hintText }: Readonly<{ hintText: string }>) {
  return (
    <div className="flex flex-wrap justify-between gap-2 border-t border-white/10 px-6 py-4 text-[13px] text-gray-300">
      <span>
        CrystalTides <span className="text-(--accent) font-semibold">CMD</span>
      </span>
      <span>{hintText}</span>
    </div>
  );
}

export default function CommandPalette({ forceOpen = false }: Readonly<CommandPaletteProps>) {
  const [isOpen, setIsOpen] = useState(forceOpen);
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { profile } = useAuth();

  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      inputRef.current?.focus();
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const go = (path: string) => () => {
    navigate(path);
  };

  const actions: ActionSection[] = [
    {
      section: 'Navegación',
      items: [
        { id: 'home', label: t('nav.home', 'Inicio'), icon: <Home />, action: go('/') },
        {
          id: 'account',
          label: t('nav.account', 'Mi Cuenta'),
          icon: <User />,
          action: go('/account'),
        },
        {
          id: 'staff',
          label: t('nav.staff', 'Staff'),
          icon: <Users />,
          action: go('/#staff'),
        },
        { id: 'map', label: t('nav.map', 'Mapa'), icon: <Map />, action: go('/map') },
        {
          id: 'forum',
          label: t('nav.forum', 'Foro'),
          icon: <HelpCircle />,
          action: go('/forum'),
        },
        {
          id: 'support',
          label: t('nav.support', 'Soporte'),
          icon: <HelpCircle />,
          action: go('/support'),
        },
      ],
    },
    {
      section: 'Social',
      items: [
        {
          id: 'discord',
          label: 'Discord',
          icon: <DiscordIcon />,
          action: () => {
            window.open('https://discord.com/invite/TDmwYNnvyT', '_blank', 'noopener,noreferrer');
          },
        },
      ],
    },
  ];

  if (isStaff(profile)) {
    actions.unshift({
      section: t('nav.section_admin', 'Administración'),
      items: [
        {
          id: 'admin',
          label: t('account.admin_panel', 'Panel de Admin'),
          icon: <Shield />,
          action: go('/admin'),
        },
        {
          id: 'config',
          label: t('admin.headers.settings', 'Configuración del Sitio'),
          icon: <Settings />,
          action: go('/admin?tab=settings'),
        },
      ],
    });
  }

  const flattenItems = actions.flatMap((section) => section.items);
  const filteredItems = flattenItems.filter((item) =>
    item.label.toLowerCase().includes(query.toLowerCase()),
  );

  useEffect(() => {
    const handleNav = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % (filteredItems.length || 1));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % (filteredItems.length || 1));
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredItems[selectedIndex]) {
          filteredItems[selectedIndex].action();
          setIsOpen(false);
          setQuery('');
        }
      }
    };

    window.addEventListener('keydown', handleNav);
    return () => window.removeEventListener('keydown', handleNav);
  }, [isOpen, filteredItems, selectedIndex]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[10000] flex items-start justify-center px-4 pt-[15vh]">
          <button
            type="button"
            aria-label={t('common.dismiss_backdrop', 'Descartar fondo del diálogo')}
            tabIndex={-1}
            className="fixed inset-0 size-full cursor-default border-0 bg-black/70 p-0 backdrop-blur-sm"
            onClick={() => setIsOpen(false)}
          />
          <MotionDialog
            open
            aria-modal="true"
            aria-label={t('nav.command_palette', 'Paleta de comandos')}
            initial={{ opacity: 0, scale: 0.97, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.1 }}
            className="z-1 max-w-160 border-white/12 relative mx-auto flex w-full flex-col overflow-hidden rounded-3xl border bg-[#0a0c11] p-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="focus-within:border-(--accent) flex items-center gap-4 border-b border-white/10 px-5 py-4 transition-colors">
              <Search aria-hidden="true" className="size-5 shrink-0 text-gray-300" />
              <input
                ref={inputRef}
                aria-label={t('nav.search_commands_placeholder', 'Busca un comando o página...')}
                value={query}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                placeholder={t('nav.search_commands_placeholder', 'Busca un comando o página...')}
                className="min-h-11 w-full min-w-0 border-0 bg-transparent text-lg text-white outline-none placeholder:text-gray-400 sm:text-xl"
              />
              <kbd
                className={`${EYEBROW} rounded-lg border border-white/20 px-2.5 py-1.5 text-gray-300`}
              >
                ESC
              </kbd>
            </div>

            <CommandPaletteList
              items={filteredItems}
              selectedIndex={selectedIndex}
              setSelectedIndex={setSelectedIndex}
              emptyText={t('nav.no_results', 'No se encontraron resultados')}
              onSelect={(item) => {
                item.action();
                setIsOpen(false);
                setQuery('');
              }}
            />

            <CommandPaletteFooter
              hintText={t('nav.command_palette_hint', 'Usa las flechas para navegar')}
            />
          </MotionDialog>
        </div>
      )}
    </AnimatePresence>
  );
}
