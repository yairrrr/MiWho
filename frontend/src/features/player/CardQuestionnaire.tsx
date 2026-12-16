import { useEffect, useState } from 'react'

import { fetchQuestionnaire } from '../../api/roomApi'
import type { SendFn } from '../../hooks/useGameConnection'
import { useI18n } from '../../i18n/I18n'
import { CollectionNotice } from '../../legal/CollectionNotice'
import { usePrivacyInfo } from '../../legal/privacyInfo'
import type { ErrorResponse, ProfileField, Questionnaire, QuestionnaireCard } from '../../types'
import { PROFILE_FIELDS } from './profileSchema'
import { SuggestInput } from './SuggestInput'
import { Art } from '../../components/Art'

type Answers = Record<string, string | number>

const SCALE = [1, 2, 3, 4, 5]

/**
 * The audience/topic questionnaire: one card at a time, one tap per card.
 * Skipping a card is the opt-out — a skipped card is never sent.
 */
export function CardQuestionnaire({
  roomCode,
  playerId,
  displayName,
  send,
  serverError,
  connected = true,
}: {
  roomCode: string
  playerId: string
  displayName: string
  send: SendFn
  serverError: ErrorResponse['error'] | null
  connected?: boolean
}) {
  const { t } = useI18n()
  const privacy = usePrivacyInfo()
  const [questionnaire, setQuestionnaire] = useState<Questionnaire | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // -1 is the intro; cards.length is the review screen.
  const [step, setStep] = useState(-1)
  const [answers, setAnswers] = useState<Answers>({})
  const [submitting, setSubmitting] = useState(false)
  const [sendFailed, setSendFailed] = useState(false)

  useEffect(() => {
    const abort = new AbortController()
    setLoadFailed(false)
    fetchQuestionnaire(roomCode, abort.signal).then(setQuestionnaire).catch(() => {
      if (!abort.signal.aborted) setLoadFailed(true)
    })
    return () => abort.abort()
  }, [roomCode, attempt])

  useEffect(() => {
    // A server rejection re-opens the review screen for correction.
    if (serverError !== null || !connected) setSubmitting(false)
  }, [serverError, connected])

  if (questionnaire === null) {
    return (
      <div className="stage centered-stage">
        <p className="waiting-copy" role="status">{t(loadFailed ? 'We could not load the questions.' : 'Loading the questions…')}</p>
        {loadFailed && <button type="button" className="ghost-button" onClick={() => setAttempt(attempt + 1)}>{t('Try again')}</button>}
      </div>
    )
  }

  const cards = questionnaire.cards
  const answered = cards.filter((card) => answers[card.field_key] !== undefined).length

  if (step < 0) {
    return (
      <div className="stage card-stage">
        <div>
          <p className="eyebrow">{t('You’re in, {name}!', { name: displayName })}</p>
          <h2>{questionnaire.topic_title ? t('Tonight’s topic: {title}', { title: questionnaire.topic_title }) : t('Tell the group about you')}</h2>
          <p className="card-copy">{t('{count} quick cards, one tap each. The game is built from your answers.', { count: cards.length })}</p>
        </div>
        <p className="privacy-hint skip-hint">{t('Any card you answer can appear in the game. Not comfortable with one? Tap Skip and it is never sent.')}</p>
        <CollectionNotice info={privacy.info} cards />
        {privacy.status !== 'ready' && <div className="policy-availability">
          <p role="status">{t(privacy.status === 'loading' ? 'Loading the server’s current retention settings…' : 'Current retention settings are unavailable. Please retry before submitting personal information.')}</p>
          {privacy.status === 'unavailable' && <button type="button" className="ghost-button" onClick={privacy.retry}>{t('Try again')}</button>}
        </div>}
        <button type="button" className="primary-button join-button" disabled={privacy.status !== 'ready'} onClick={() => setStep(0)}>
          {t('Let’s start')}
        </button>
      </div>
    )
  }

  function answer(card: QuestionnaireCard, value: string | number | undefined) {
    const next = { ...answers }
    if (value === undefined || value === '') delete next[card.field_key]
    else next[card.field_key] = value
    setAnswers(next)
    setStep(step + 1)
  }

  function submit() {
    const fields: ProfileField[] = cards
      .filter((card) => answers[card.field_key] !== undefined)
      .map((card) => ({ field_key: card.field_key, value: answers[card.field_key], allow_question_usage: true }))
    setSendFailed(false)
    if (send('player.profile_submit', { player_id: playerId, fields })) setSubmitting(true)
    else setSendFailed(true)
  }

  if (step >= cards.length) {
    const enough = answered >= questionnaire.min_answers
    return (
      <div className="stage card-stage centered-stage">
        <Art name="success" className="big-check" />
        <h2>{t('That’s all the cards!')}</h2>
        <p className="card-copy">{t('You answered {count} of {total} cards.', { count: answered, total: cards.length })}</p>
        {!enough && <p className="status-message error-message" role="alert">
          {t('Answer at least {count} cards to join the game.', { count: questionnaire.min_answers })}
        </p>}
        {sendFailed && <p className="status-message error-message" role="alert">{t('Still connecting — please try again in a second.')}</p>}
        <button type="button" className="primary-button join-button" disabled={!enough || submitting} onClick={submit}>
          {t(submitting ? 'Saving…' : 'Send my answers')}
        </button>
        <button type="button" className="ghost-button" disabled={submitting} onClick={() => setStep(cards.length - 1)}>{t('Back')}</button>
      </div>
    )
  }

  const card = cards[step]
  return (
    <div className="stage card-stage">
      <div className="card-progress" role="progressbar" aria-valuemin={1} aria-valuemax={cards.length} aria-valuenow={step + 1}
        aria-label={t('Card {current} of {total}', { current: step + 1, total: cards.length })}>
        <span style={{ inlineSize: `${((step + 1) / cards.length) * 100}%` }} />
      </div>
      <p className="question-count">{t('Card {current} of {total}', { current: step + 1, total: cards.length })}</p>
      <CardBody key={card.field_key} card={card} current={answers[card.field_key]} onAnswer={(value) => answer(card, value)} />
      <div className="card-nav">
        <button type="button" className="ghost-button" disabled={step === 0} onClick={() => setStep(step - 1)}>{t('Back')}</button>
        <button type="button" className="ghost-button" onClick={() => answer(card, undefined)}>{t('Skip')}</button>
      </div>
    </div>
  )
}

function CardBody({
  card,
  current,
  onAnswer,
}: {
  card: QuestionnaireCard
  current: string | number | undefined
  onAnswer: (value: string | number | undefined) => void
}) {
  const { t } = useI18n()
  const [draft, setDraft] = useState(typeof current === 'string' ? current : '')
  const base = card.kind === 'base' ? PROFILE_FIELDS.find((spec) => spec.key === card.field_key) : undefined
  const inputId = `card-${card.field_key}`
  const prompt = base ? t(base.label) : card.prompt

  if (card.kind === 'scale') {
    return (
      <>
        <h2 className="card-prompt" id={inputId}>{prompt}</h2>
        <div className="scale-row" role="group" aria-labelledby={inputId} dir="ltr">
          {SCALE.map((value) => (
            <button key={value} type="button" className={current === value ? 'scale-button is-chosen' : 'scale-button'}
              aria-pressed={current === value} onClick={() => onAnswer(value)}>{value}</button>
          ))}
        </div>
        <div className="scale-ends" dir="ltr"><span>{card.low}</span><span>{card.high}</span></div>
      </>
    )
  }

  const choices = base?.kind === 'choice'
    ? (base.choices ?? []).map((choice) => ({ value: choice as string | number, label: t(choice) }))
    : card.kind === 'choice' ? card.options.map((label, index) => ({ value: index as string | number, label })) : null
  if (choices !== null) {
    return (
      <>
        <h2 className="card-prompt" id={inputId}>{prompt}</h2>
        <div className={choices.length > 4 ? 'card-options is-dense' : 'card-options'} role="group" aria-labelledby={inputId}>
          {choices.map((choice) => (
            <button key={choice.value} type="button" className={current === choice.value ? 'card-option is-chosen' : 'card-option'}
              aria-pressed={current === choice.value} onClick={() => onAnswer(choice.value)}>{choice.label}</button>
          ))}
        </div>
      </>
    )
  }

  const maxLength = base?.maxLength ?? card.max_length
  const shared = {
    id: inputId, dir: 'auto' as const, value: draft, maxLength, autoComplete: 'off',
    placeholder: base?.placeholder ? t(base.placeholder) : undefined,
  }
  return (
    <form className="card-text" onSubmit={(event) => { event.preventDefault(); onAnswer(draft.trim()) }}>
      <label className="card-prompt" htmlFor={inputId}>{prompt}</label>
      {base?.suggest
        ? <SuggestInput {...shared} field={card.field_key} onValueChange={setDraft} />
        : <input {...shared} onChange={(event) => setDraft(event.target.value)} />}
      <button type="submit" className="primary-button" disabled={draft.trim() === ''}>{t('Next')}</button>
    </form>
  )
}
