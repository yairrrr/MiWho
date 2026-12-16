import { useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from '../../i18n/I18n'
import type { Topic, TopicCatalog } from '../../types'
import { CloseIcon } from '../../components/Icons'

const FINAL_LETTERS: Record<string, string> = { 'ם': 'מ', 'ן': 'נ', 'ץ': 'צ', 'ף': 'פ', 'ך': 'כ' }

/** Hebrew final letters fold into their regular form, so "חרם" finds "חרמות". */
function searchKey(text: string): string {
  return text.toLowerCase().replace(/[םןץףך]/g, (letter) => FINAL_LETTERS[letter])
}

/** Search + category filter over the topics available to the chosen audience. */
export function TopicPicker({
  categories,
  topics,
  selectedId,
  onPick,
  onClose,
}: {
  categories: TopicCatalog['categories']
  topics: Topic[]
  selectedId: string | null
  onPick: (topic: Topic) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string | null>(null)

  useEffect(() => {
    const element = dialog.current
    if (element !== null && !element.open) element.showModal?.()
  }, [])

  const usedCategories = useMemo(
    () => categories.filter((item) => topics.some((topic) => topic.category === item.category_id)),
    [categories, topics],
  )
  const needle = searchKey(query.trim())
  const visible = topics.filter((topic) =>
    (category === null || topic.category === category)
    && (needle === '' || searchKey(topic.title).includes(needle) || searchKey(topic.blurb).includes(needle)))

  return (
    <dialog ref={dialog} className="topic-dialog" aria-labelledby="topic-dialog-title"
      onClose={onClose} onClick={(event) => { if (event.target === dialog.current) onClose() }}>
      <div className="topic-dialog-body">
        <header>
          <h3 id="topic-dialog-title">{t('Choose a topic')}</h3>
          <button type="button" className="topic-clear" aria-label={t('Close')} onClick={onClose}><CloseIcon /></button>
        </header>
        <input type="search" className="topic-search" value={query} autoFocus
          placeholder={t('Search topics…')} aria-label={t('Search topics…')}
          onChange={(event) => setQuery(event.target.value)} />
        <div className="pill-row" role="group" aria-label={t('Categories')}>
          <button type="button" aria-pressed={category === null}
            className={category === null ? 'toggle-pill is-active' : 'toggle-pill'} onClick={() => setCategory(null)}>
            {t('All')}
          </button>
          {usedCategories.map((item) => (
            <button key={item.category_id} type="button" aria-pressed={category === item.category_id}
              className={category === item.category_id ? 'toggle-pill is-active' : 'toggle-pill'}
              onClick={() => setCategory(item.category_id)}>
              {item.title}
            </button>
          ))}
        </div>
        <ul className="topic-list">
          {visible.map((topic) => (
            <li key={topic.topic_id}>
              <button type="button" className={topic.topic_id === selectedId ? 'topic-option is-chosen' : 'topic-option'}
                aria-pressed={topic.topic_id === selectedId} onClick={() => onPick(topic)}>
                <strong>{topic.title}</strong>
                <span>{topic.blurb}</span>
              </button>
            </li>
          ))}
        </ul>
        {visible.length === 0 && <p className="waiting-copy" role="status">{t('No topics match.')}</p>}
      </div>
    </dialog>
  )
}
