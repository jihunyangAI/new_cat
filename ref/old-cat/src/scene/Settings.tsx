// 설정 (doc/screens.md 3.12): 언어, 한국어 학습 모드, 소리 크기, 아침 알림

import { useState } from 'preact/hooks'
import type { Lang } from '../../shared/lang'
import { getVolumes, play, setVolumes, SOUNDS } from '../audio/sound'
import { getLang, learnMode, setLang, setLearn, T, t } from '../i18n'
import type { PushState } from '../net/push'

/** 실제 녹음 출처 (CC BY-SA 등 표기가 필요한 것) */
function soundCredits(): { source: string; license: string; page?: string }[] {
  const seen = new Map<string, { source: string; license: string; page?: string }>()
  for (const def of Object.values(SOUNDS)) {
    for (const f of def.files as unknown as { source?: string; license?: string; page?: string }[]) {
      if (!f.source || !f.source.startsWith('Wikimedia')) continue
      seen.set(f.source + f.license, { source: f.source, license: f.license ?? '', page: f.page })
    }
  }
  return [...seen.values()]
}

const LANGS: { id: Lang; label: string }[] = [
  { id: 'ar', label: 'العربية' },
  { id: 'en', label: 'English' },
  { id: 'ko', label: '한국어' },
]

export function Settings({ push, onPush, onClose }: { push: PushState; onPush: () => void; onClose: () => void }) {
  const lang = getLang()
  const [vol, setVol] = useState(getVolumes)
  const change = (k: 'pearl' | 'home', v: number) => {
    const next = { ...vol, [k]: v }
    setVol(next)
    setVolumes(next)
  }
  return (
    <section class="settings" data-testid="settings" onPointerDown={(e) => e.stopPropagation()}>
      <header class="nb-head">
        <button type="button" aria-label={t('set.back')} data-testid="settings-back" onClick={onClose}>
          {lang === 'ar' ? '→' : '←'}
        </button>
        <span class="nb-title">
          <T k="set.title" />
        </span>
        <span style={{ width: '40px' }} />
      </header>
      <div class="set-body">
        <h3>
          <T k="set.lang" />
        </h3>
        <div class="set-langs" role="radiogroup">
          {LANGS.map((l) => (
            <button
              type="button"
              key={l.id}
              role="radio"
              aria-checked={lang === l.id}
              class={lang === l.id ? 'on' : ''}
              data-testid={`set-lang-${l.id}`}
              lang={l.id}
              onClick={() => setLang(l.id)}
            >
              {l.label}
            </button>
          ))}
        </div>
        {lang === 'ko' && (
          <label class="set-row">
            <span>
              <T k="set.learn" />
            </span>
            <input type="checkbox" data-testid="set-learn" checked={learnMode()} onChange={(e) => setLearn((e.target as HTMLInputElement).checked)} />
          </label>
        )}
        {lang === 'ar' && (
          <p class="set-hint">
            ✏️ <T k="fix.hint" />
          </p>
        )}

        <h3>
          <T k="set.sound" />
        </h3>
        <label class="set-row">
          <span>
            <T k="set.pearlSound" />
          </span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={vol.pearl}
            data-testid="set-vol-pearl"
            onInput={(e) => change('pearl', Number((e.target as HTMLInputElement).value))}
            onChange={() => void play('trill', { volume: 0.6 })}
          />
        </label>
        <label class="set-row">
          <span>
            <T k="set.homeSound" />
          </span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={vol.home}
            data-testid="set-vol-home"
            onInput={(e) => change('home', Number((e.target as HTMLInputElement).value))}
          />
        </label>

        <h3>
          <T k="set.notify" />
        </h3>
        {push === 'unsupported' ? (
          <p class="set-hint">
            <T k="set.homeOnly" />
          </p>
        ) : (
          <button type="button" class={`set-row set-toggle ${push === 'on' ? 'on' : ''}`} data-testid="shelf-push" onClick={onPush} disabled={push === 'denied'}>
            <span>
              🔔 <T k="set.morning" />
            </span>
            <b>{push === 'on' ? t('set.on') : push === 'denied' ? t('set.blocked') : t('set.off')}</b>
          </button>
        )}

        <details class="set-credits" data-testid="sound-credits">
          <summary>
            <T k="set.credits" />
          </summary>
          <ul dir="ltr">
            {soundCredits().map((c) => (
              <li key={c.source + c.license}>
                {c.page ? (
                  <a href={c.page} target="_blank" rel="noopener noreferrer">
                    {c.source}
                  </a>
                ) : (
                  c.source
                )}{' '}
                · {c.license}
              </li>
            ))}
            <li>Other sounds: generated for Pearl (Mirelo SFX)</li>
          </ul>
        </details>

        <p class="set-foot">
          <T k="set.footer" />
        </p>
      </div>
    </section>
  )
}
