import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createRoom, fetchTopics, RestApiError } from '../../api/roomApi'
import { publicError, useI18n } from '../../i18n/I18n'
import type { Language, MessageKey } from '../../i18n/messages'
import { AUDIENCES, type Audience, type CreateRoomResponse, type ErrorResponse, type Topic, type TopicCatalog } from '../../types'
import { TopicPicker } from './TopicPicker'
import { BriefcaseIcon, CapIcon, ChevronIcon, CloseIcon, SmileIcon, SparklesIcon, TagIcon, UsersIcon } from '../../components/Icons'
import { Art } from '../../components/Art'

const AUDIENCE_LABELS: Record<Audience, MessageKey> = {
  kids: 'Kids',
  teens: 'Teens',
  friends: 'Friends & family',
  work: 'Work team',
}

const AUDIENCE_ICONS: Record<Audience, () => ReactNode> = {
  kids: SmileIcon,
  teens: CapIcon,
  friends: UsersIcon,
  work: BriefcaseIcon,
}

/** The question bank is written in Hebrew; other setups keep the classic game. */
function isClassic(language: Language): boolean {
  return language !== 'he' || new URLSearchParams(window.location.search).has('classic')
}

export function HostRoomEntry({ onCreated }: { onCreated: (room: CreateRoomResponse) => void }) {
  const { t, language } = useI18n()
  const classic = isClassic(language)
  const [error, setError] = useState<MessageKey | ErrorResponse['error'] | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [count, setCount] = useState('5')
  const [gameLanguage, setGameLanguage] = useState<Language | null>(null)
  const [audience, setAudience] = useState<Audience>('friends')
  const [catalog, setCatalog] = useState<TopicCatalog | null>(null)
  const [topic, setTopic] = useState<Topic | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const isPending = useRef(false)

  useEffect(() => {
    if (classic) return
    const abort = new AbortController()
    fetchTopics(abort.signal).then(setCatalog)
    return () => abort.abort()
  }, [classic])

  function chooseAudience(next: Audience) {
    setAudience(next)
    // A topic written for another audience cannot stay selected.
    if (topic !== null && !topic.audiences.includes(next)) setTopic(null)
  }

  async function handleCreateRoom(event: FormEvent) {
    event.preventDefault()
    if (isPending.current) return
    const questionCount = Number(count)
    if (!/^\d+$/.test(count) || !Number.isInteger(questionCount) || questionCount < 1 || questionCount > 50) {
      setError('Choose a whole number from 1 to 50.')
      document.getElementById('question-count')?.focus()
      return
    }
    isPending.current = true
    setIsLoading(true)
    setError(null)
    try {
      onCreated(await createRoom(classic
        ? { question_count: questionCount, language: gameLanguage ?? language, question_source: 'algorithmic' }
        : { question_count: questionCount, language: 'he', question_source: 'algorithmic', audience, topic_id: topic?.topic_id ?? null }))
    } catch (error) {
      setError(error instanceof RestApiError ? error.response.error : 'We could not create a room. Please try again.')
    } finally {
      isPending.current = false
      setIsLoading(false)
    }
  }

  const topicsForAudience = catalog?.topics.filter((item) => item.audiences.includes(audience)) ?? []

  return (
    <section className="entry-card host-card" aria-labelledby="host-title">
      <Art name="crown" className="card-art" />
      <div className="card-heading">
        <p className="card-kicker">{t('Hosting the group?')}</p>
        <h2 id="host-title">{t('Start a new room')}</h2>
      </div>
      <p className="card-copy">{t('Create a room on the big screen, then share the code so everyone can join from their phone.')}</p>
      <form onSubmit={handleCreateRoom} noValidate>
        <fieldset className="room-settings" disabled={isLoading}>
          <div className="count-row">
          <label htmlFor="question-count">{t('Number of questions')}</label>
          <div className="count-stepper" dir="ltr">
            <button type="button" aria-label={t('Fewer questions')} disabled={Number(count) <= 1}
              onClick={() => setCount(String(Math.max(1, (Number(count) || 5) - 1)))}>−</button>
            <input id="question-count" type="number" inputMode="numeric" min={1} max={50} step={1}
              value={count} onChange={(e) => setCount(e.target.value)} aria-invalid={error === 'Choose a whole number from 1 to 50.' || undefined}
              aria-describedby={error === 'Choose a whole number from 1 to 50.' ? 'count-help host-entry-error' : 'count-help'} />
            <button type="button" aria-label={t('More questions')} disabled={Number(count) >= 50}
              onClick={() => setCount(String(Math.min(50, (Number(count) || 5) + 1)))}>+</button>
          </div>
          <small id="count-help">{t('Choose 1–50 questions.')}</small>
          </div>

          {classic ? (
            <>
              <label htmlFor="game-language">{t('Game language')}</label>
              <select id="game-language" value={gameLanguage ?? language}
                onChange={(e) => setGameLanguage(e.target.value === 'he' ? 'he' : 'en')}>
                <option value="en">{t('English')}</option><option value="he">{t('Hebrew')}</option>
              </select>
              <small>{t('Everyone receives the same questions in this language.')}</small>
            </>
          ) : (
            <>
              <span className="settings-label" id="audience-label">{t('Who is playing?')}</span>
              <div className="pill-row" role="radiogroup" aria-labelledby="audience-label">
                {AUDIENCES.map((option) => (
                  <button key={option} type="button" role="radio" aria-checked={audience === option}
                    className={audience === option ? 'toggle-pill is-active' : 'toggle-pill'}
                    onClick={() => chooseAudience(option)}>
                    {AUDIENCE_ICONS[option]()}{t(AUDIENCE_LABELS[option])}
                  </button>
                ))}
              </div>

              <span className="settings-label" id="topic-label">{t('Topic (optional)')}</span>
              {topic === null ? (
                <button type="button" className="topic-button" aria-labelledby="topic-label topic-choose"
                  disabled={topicsForAudience.length === 0} onClick={() => setPickerOpen(true)}>
                  <TagIcon /><span id="topic-choose">{t('Choose a topic')}</span><ChevronIcon />
                </button>
              ) : (
                <div className="topic-chosen">
                  <button type="button" className="topic-button is-chosen" onClick={() => setPickerOpen(true)}
                    aria-label={t('Change topic: {title}', { title: topic.title })}>
                    <strong>{topic.title}</strong><span>{topic.blurb}</span>
                  </button>
                  <button type="button" className="topic-clear" aria-label={t('Remove topic')} onClick={() => setTopic(null)}><CloseIcon /></button>
                </div>
              )}
            </>
          )}

          <button className="primary-button host-button" type="submit">
            {t(isLoading ? 'Creating room…' : 'Create Room')}<SparklesIcon />
          </button>
        </fieldset>
      </form>
      {error !== null && <p id="host-entry-error" className="status-message error-message" role="alert">
        {typeof error === 'string' ? t(error) : publicError(language, error)}
      </p>}
      {pickerOpen && catalog !== null && (
        <TopicPicker
          categories={catalog.categories}
          topics={topicsForAudience}
          selectedId={topic?.topic_id ?? null}
          onPick={(picked) => { setTopic(picked); setPickerOpen(false) }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </section>
  )
}
