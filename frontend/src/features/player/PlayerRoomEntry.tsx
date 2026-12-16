import { useI18n, publicError, direction } from '../../i18n/I18n'
import { type FormEvent, useRef, useState } from 'react'

import { joinRoom, RestApiError } from '../../api/roomApi'
import type { MessageKey } from '../../i18n/messages'
import type { ErrorResponse, JoinRoomResponse } from '../../types'
import { HashIcon, PlayIcon, SparklesIcon, UserIcon } from '../../components/Icons'
import { AvatarFigure, encodeLook, randomLook } from '../../components/Avatar'
import { AvatarDesigner } from './AvatarDesigner'
import { Art } from '../../components/Art'

const GENERIC_JOIN_ERROR = 'We could not join the room. Please try again.'

export function PlayerRoomEntry({
  initialRoomCode = '',
  onJoined,
}: {
  initialRoomCode?: string
  onJoined: (roomCode: string, response: JoinRoomResponse) => void
}) {
  const { t, language } = useI18n()
  const [roomCode, setRoomCode] = useState(initialRoomCode)
  const [displayName, setDisplayName] = useState('')
  // Everyone starts with a random character; designing one is optional.
  const [look, setLook] = useState(() => randomLook())
  const [designing, setDesigning] = useState(false)
  const [errorMessage, setErrorMessage] = useState<MessageKey | ErrorResponse['error'] | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const isPending = useRef(false)
  const [invalidField, setInvalidField] = useState<'room-code' | 'display-name' | null>(null)

  function invalid(field: 'room-code' | 'display-name', message: MessageKey) {
    setInvalidField(field)
    setErrorMessage(message)
    document.getElementById(field)?.focus()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isPending.current) {
      return
    }

    const trimmedDisplayName = displayName.trim()
    if (roomCode.trim().length === 0) {
      invalid('room-code', 'Enter a room code to continue.')
      return
    }
    if (trimmedDisplayName.length === 0) {
      invalid('display-name', 'Enter a display name to continue.')
      return
    }
    if (trimmedDisplayName.length > 20) {
      invalid('display-name', 'Display name must be 20 characters or fewer.')
      return
    }

    isPending.current = true
    setIsLoading(true)
    setErrorMessage(null)
    setInvalidField(null)

    try {
      const response = await joinRoom(roomCode, { display_name: displayName, avatar: encodeLook(look) })
      onJoined(roomCode.trim().toUpperCase(), response)
    } catch (error) {
      setErrorMessage(
        error instanceof RestApiError ? error.response.error : GENERIC_JOIN_ERROR,
      )
    } finally {
      isPending.current = false
      setIsLoading(false)
    }
  }

  return (
    <section className="entry-card player-card" aria-labelledby="player-title">
      <Art name="join" className="card-art" />
      <div className="card-heading">
        <p className="card-kicker">{t("Ready to play?")}</p>
        <h2 id="player-title">{t("Join your friends")}</h2>
      </div>
      <p className="card-copy">{t("Enter the room code from your host and choose the name everyone will see.")}</p>

      <form className="join-form" onSubmit={handleSubmit} noValidate>
        <label className="sr-only" htmlFor="room-code">{t("Room Code")}</label>
        <div className="icon-field"><HashIcon />
        <input
          id="room-code"
          required aria-required="true"
          aria-invalid={invalidField === 'room-code' || undefined}
          aria-describedby={invalidField === 'room-code' ? 'join-entry-error' : undefined}
          dir="ltr"
          name="room_code"
          value={roomCode}
          onChange={(event) => setRoomCode(event.target.value)}
          placeholder={t("e.g. K7PW3N")}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={12}
          disabled={isLoading}
        />
        </div>

        <label className="sr-only" htmlFor="display-name">{t("Display Name")}</label>
        <div className="icon-field"><UserIcon />
        <input
          id="display-name"
          required aria-required="true"
          aria-invalid={invalidField === 'display-name' || undefined}
          aria-describedby={invalidField === 'display-name' ? 'join-entry-error' : undefined}
          dir={displayName ? 'auto' : direction(language)}
          name="display_name"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          placeholder={t("What should we call you?")}
          autoComplete="nickname"
          maxLength={40}
          disabled={isLoading}
        />
        </div>

        <div className="avatar-picker">
          <AvatarFigure look={look} className="avatar-picker-figure" />
          <div className="avatar-picker-text">
            <strong>{t('Your character')}</strong>
            <span>{t('This is how everyone will see you in the game.')}</span>
          </div>
          <div className="avatar-picker-actions">
            <button type="button" className="ghost-button" onClick={() => setDesigning(true)} disabled={isLoading}>{t('Design')}</button>
            <button type="button" className="ghost-button" onClick={() => setLook(randomLook())} disabled={isLoading}><SparklesIcon />{t('Shuffle')}</button>
          </div>
        </div>

        <button className="primary-button join-button" type="submit" disabled={isLoading}>
          {t(isLoading ? 'Joining…' : 'Join Room')}<PlayIcon />
        </button>
      </form>

      {designing && <AvatarDesigner look={look} onChange={setLook} onClose={() => setDesigning(false)} />}

      {errorMessage !== null && (
        <p id="join-entry-error" className="status-message error-message" role="alert">
          {typeof errorMessage === 'string' ? t(errorMessage) : publicError(language, errorMessage)}
        </p>
      )}
    </section>
  )
}
