import { useEffect, useRef, useState } from 'react'

import {
  AVATAR_CHOICES,
  AVATAR_SLOTS,
  AvatarFigure,
  randomLook,
  type AvatarLook,
  type AvatarSlot,
} from '../../components/Avatar'
import { CloseIcon, SparklesIcon } from '../../components/Icons'
import { useI18n } from '../../i18n/I18n'
import type { MessageKey } from '../../i18n/messages'

const SLOT_NAMES: Record<AvatarSlot, MessageKey> = {
  color: 'Color',
  eyes: 'Eyes',
  mouth: 'Mouth',
  hair: 'Hair',
  hairColor: 'Hair color',
  hat: 'Hats',
  glasses: 'Glasses',
  earrings: 'Earrings',
  face: 'Face',
  neck: 'Neck',
}

/** Slots whose first choice means "nothing here". */
const OPTIONAL: ReadonlySet<AvatarSlot> = new Set(['mouth', 'hair', 'hat', 'glasses', 'earrings', 'face', 'neck'])

/** Hair colour only shows on hair, so its tiles preview on a hairstyle. */
function tileLook(look: AvatarLook, slot: AvatarSlot, choice: number): AvatarLook {
  const next = { ...look, [slot]: choice }
  if (slot === 'hairColor' && look.hair === 0 && ![1, 2, 3, 8, 9].includes(look.face)) {
    next.hair = 3
    next.hat = 0
  }
  return next
}

/** The character workshop: pick a part, then pick how it looks. */
export function AvatarDesigner({
  look,
  onChange,
  onClose,
}: {
  look: AvatarLook
  onChange: (look: AvatarLook) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)
  const [slot, setSlot] = useState<AvatarSlot>('color')

  useEffect(() => {
    const element = dialog.current
    if (element !== null && !element.open) element.showModal?.()
  }, [])

  const part = t(SLOT_NAMES[slot])

  return (
    <dialog ref={dialog} className="topic-dialog avatar-dialog" aria-labelledby="avatar-dialog-title"
      onClose={onClose} onClick={(event) => { if (event.target === dialog.current) onClose() }}>
      <div className="topic-dialog-body">
        <header>
          <h3 id="avatar-dialog-title">{t('Design your character')}</h3>
          <button type="button" className="topic-clear" aria-label={t('Close')} onClick={onClose}><CloseIcon /></button>
        </header>

        <div className="avatar-stage">
          <AvatarFigure look={look} className="avatar-stage-figure" />
          <button type="button" className="ghost-button" onClick={() => onChange(randomLook())}>
            <SparklesIcon />{t('Surprise me')}
          </button>
        </div>

        <div className="pill-row avatar-tabs" role="group" aria-label={t('Character parts')}>
          {AVATAR_SLOTS.map((name) => (
            <button key={name} type="button" aria-pressed={slot === name}
              className={slot === name ? 'toggle-pill is-active' : 'toggle-pill'} onClick={() => setSlot(name)}>
              {t(SLOT_NAMES[name])}
            </button>
          ))}
        </div>

        <div className="avatar-options" role="group" aria-label={part}>
          {Array.from({ length: AVATAR_CHOICES[slot] }, (_, choice) => {
            const none = choice === 0 && OPTIONAL.has(slot)
            return (
              <button key={choice} type="button" className="avatar-option" aria-pressed={look[slot] === choice}
                aria-label={none ? t('{part}: none', { part }) : t('{part}: option {number}', { part, number: OPTIONAL.has(slot) ? choice : choice + 1 })}
                onClick={() => onChange({ ...look, [slot]: choice })}>
                <AvatarFigure look={tileLook(look, slot, choice)} />
                {none && <span className="avatar-option-none">{t('None')}</span>}
              </button>
            )
          })}
        </div>

        <button type="button" className="primary-button" onClick={onClose}>{t('Done')}</button>
      </div>
    </dialog>
  )
}
