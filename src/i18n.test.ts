import { describe, expect, it } from 'vitest'
import { STRINGS, dirOf, pickLang } from './i18n'
import { ROOMS } from './rooms'

describe('문구', () => {
  it('모든 문구에 세 언어가 있다', () => {
    for (const [key, s] of Object.entries(STRINGS)) {
      for (const l of ['ko', 'ar', 'en'] as const) {
        expect(s[l]?.trim(), `${key}.${l}`).toBeTruthy()
      }
    }
  })

  it('모든 방 이름에 세 언어가 있다', () => {
    for (const room of Object.values(ROOMS)) {
      for (const l of ['ko', 'ar', 'en'] as const) {
        expect(room.name[l]?.trim(), `${room.id}.${l}`).toBeTruthy()
      }
    }
  })
})

describe('언어 고르기', () => {
  it('기기 언어를 따른다', () => {
    expect(pickLang(['ar-BH', 'en-US'])).toBe('ar')
    expect(pickLang(['ko-KR'])).toBe('ko')
    expect(pickLang(['en-GB', 'ar'])).toBe('en')
  })

  it('세 언어가 아니면 영어', () => {
    expect(pickLang(['fr-FR', 'de'])).toBe('en')
    expect(pickLang([])).toBe('en')
  })

  it('아랍어만 오른쪽에서 왼쪽', () => {
    expect(dirOf('ar')).toBe('rtl')
    expect(dirOf('ko')).toBe('ltr')
    expect(dirOf('en')).toBe('ltr')
  })
})
