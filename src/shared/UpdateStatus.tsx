import { useEffect } from 'react'
import { applyReadyUpdate, getUpdateStatus, retryUpdateCheck } from './swUpdate'
import retryIcon from './art/retry.webp'
import './UpdateStatus.css'

const messages = {
  checking: 'Перевіряємо оновлення…',
  preparing: 'Готуємо гру до офлайну…',
  downloading: 'Завантажуємо оновлення…',
  ready: 'Оновлення готове',
  applying: 'Відкриваємо оновлену гру…',
  current: 'Актуальна версія · доступно офлайн',
  updated: 'Оновлено · доступно офлайн',
  offline: 'Офлайн · можна грати',
  failed: 'Не вдалося оновити',
}

export default function UpdateStatus({
  status,
}: {
  status: NonNullable<ReturnType<typeof getUpdateStatus>>
}) {
  useEffect(applyReadyUpdate, [])

  const { phase, offlineReady } = status
  const busy = ['checking', 'preparing', 'downloading', 'applying'].includes(phase)
  const retry = phase === 'failed'
  let message = messages[phase]
  if (!offlineReady && phase === 'offline') message = 'Для офлайну потрібен інтернет'
  if (!offlineReady && phase === 'failed') message = 'Не вдалося підготувати офлайн-гру'

  return (
    <div className="update-status">
      <div className="update-status-note" role="status" lang="uk">
        {busy && <span className="update-status-activity" aria-hidden="true" />}
        {message}
      </div>
      {retry && (
        <button
          className="update-status-retry felt-button"
          type="button"
          lang="uk"
          aria-label="Перевірити оновлення ще раз"
          onClick={retryUpdateCheck}
        >
          <img src={retryIcon} alt="" />
        </button>
      )}
    </div>
  )
}
