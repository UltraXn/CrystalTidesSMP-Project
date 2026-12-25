import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Section from '../components/Layout/Section';
import { useTranslation } from 'react-i18next';
import { gsap } from 'gsap';
import {
  API_URL,
  JSON_HEADERS,
  QUERY_KEYS,
  SuggestionForm,
  SuggestionsWall,
  PollWidget,
  type Poll,
  type SuggestionItem,
} from '../components/Suggestions';
import FaqSection from '../components/Home/FaqSection';
import { useSEO } from '../hooks/useSEO';
import AccentTitle from '../components/UI/AccentTitle';

export default function Suggestions({ embedded = false }: Readonly<{ embedded?: boolean }> = {}) {
  const { t } = useTranslation();
  const [voted, setVoted] = useState(false);
  const queryClient = useQueryClient();

  useSEO({
    title: t('seo.suggestions.title'),
    description: t('seo.suggestions.description'),
    keywords: t('seo.suggestions.keywords'),
    canonical: 'https://crystaltidessmp.net/suggestions',
    enabled: !embedded,
  });

  const { data: pollData, isLoading: loadingPoll } = useQuery({
    queryKey: QUERY_KEYS.ACTIVE_POLL,
    queryFn: async () => {
      const res = await fetch(`${API_URL}/polls/active`);
      if (!res.ok) return null;
      const data = await res.json();
      return data?.success ? (data.data as Poll) : null;
    },
    staleTime: 30_000,
  });
  const poll = pollData ?? null;

  const {
    data: suggestions,
    isError: suggestionsFailed,
    refetch: refetchSuggestions,
  } = useQuery<SuggestionItem[]>({
    queryKey: QUERY_KEYS.SUGGESTIONS,
    queryFn: async () => {
      const res = await fetch(`${API_URL}/suggestions`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as SuggestionItem[];
    },
    staleTime: 30_000,
  });

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.suggestion-column, .polls-column',
        { opacity: 0, y: 30 },
        { opacity: 1, y: 0, stagger: 0.15, duration: 0.8, ease: 'power3.out' },
      );
    });
    return () => ctx.revert();
  }, []);

  const handleVote = async (optionId: number) => {
    if (voted || !poll) return;

    try {
      const res = await fetch(`${API_URL}/polls/vote`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ pollId: poll.id, optionId }),
      });

      if (res.ok) {
        setVoted(true);
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ACTIVE_POLL });
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <Section
      title={<AccentTitle title={t('suggestions.title')} accent={t('suggestions.title_accent')} />}
    >
      <div className="lg:gap-18 mt-14 grid grid-cols-1 gap-12 lg:grid-cols-2">
        {/* IZQUIERDA: FORMULARIO Y MURO */}
        <div className="suggestion-column flex min-w-0 flex-col gap-12">
          <SuggestionForm onSuggestionCreated={() => void refetchSuggestions()} />
          <SuggestionsWall
            suggestions={suggestions}
            failed={suggestionsFailed && !suggestions}
            onRetry={() => void refetchSuggestions()}
          />
        </div>

        {/* DERECHA: VOTACIONES Y FAQ */}
        <div className="polls-column flex min-w-0 flex-col gap-10">
          {(poll || loadingPoll) && (
            <div>
              <div className="mb-6 flex items-center gap-3">
                <h3 className="text-balance text-2xl font-extrabold tracking-tight text-white sm:text-[34px]">
                  {t('suggestions.poll_title')}
                </h3>
              </div>

              <PollWidget poll={poll} isLoading={loadingPoll} voted={voted} onVote={handleVote} />
            </div>
          )}

          <FaqSection />
        </div>
      </div>
    </Section>
  );
}
