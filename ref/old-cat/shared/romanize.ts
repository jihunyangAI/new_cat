// 한글 → 로마자 발음 (국어의 로마자 표기법을 단순하게). 한국어 학습 모드(doc/plan.md 7.9.3)에서
// 작은 글씨로 발음을 보여 줄 때 쓴다. 연음, ㅎ 거센소리, 구개음화, ㄹㄹ 정도만 반영한다.

const INI = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h']
const VOW = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i']
/** 받침을 끝소리로 읽을 때 */
const FIN = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't']
/** 다음 글자가 ㅇ으로 시작할 때 받침이 넘어가는 소리: [남는 받침, 넘어가는 소리] */
const LINK: [string, string][] = [
  ['', ''], ['', 'g'], ['', 'kk'], ['k', 's'], ['', 'n'], ['n', 'j'], ['n', ''], ['', 'd'], ['', 'r'], ['l', 'g'], ['l', 'm'],
  ['l', 'b'], ['l', 's'], ['l', 't'], ['l', 'p'], ['l', ''], ['', 'm'], ['', 'b'], ['p', 's'], ['', 's'], ['', 'ss'], ['ng', ''],
  ['', 'j'], ['', 'ch'], ['', 'k'], ['', 't'], ['', 'p'], ['', ''],
]

interface Syl {
  i: number
  v: number
  f: number
}

function split(ch: string): Syl | null {
  const c = ch.charCodeAt(0) - 0xac00
  if (c < 0 || c > 11171) return null
  return { i: Math.floor(c / 588), v: Math.floor((c % 588) / 28), f: c % 28 }
}

/** 한 단어(띄어쓰기 사이) */
function word(w: string): string {
  const chars = [...w]
  const syl = chars.map(split)
  let out = ''
  let carry: string | null = null
  for (let k = 0; k < chars.length; k++) {
    const s = syl[k]
    if (!s) {
      out += chars[k]
      carry = null
      continue
    }
    const next = syl[k + 1]
    const ini = carry ?? INI[s.i]
    carry = null
    let fin = FIN[s.f]
    if (next) {
      if (next.i === 11 && s.f !== 0) {
        // 연음: 받침이 다음 글자로 넘어간다 (같이 → gachi)
        const [keep, move] = LINK[s.f]
        fin = keep
        carry = move
        if (next.v === 20 && (s.f === 25 || s.f === 7)) carry = s.f === 25 ? 'ch' : 'j'
      } else if (s.f === 27 && [0, 3, 12].includes(next.i)) {
        // ㅎ + ㄱㄷㅈ → 거센소리 (좋다 → jota)
        fin = ''
        carry = next.i === 0 ? 'k' : next.i === 3 ? 't' : 'ch'
      } else if (next.i === 5 && (s.f === 8 || s.f === 4)) {
        // ㄹㄹ, ㄴㄹ → ll (졸려 → jollyeo)
        fin = 'l'
        carry = 'l'
      }
    }
    out +=ini + VOW[s.v] + fin
  }
  return out
}

export function romanize(text: string): string {
  return text
    .split(/(\s+)/)
    .map((w) => (/\s/.test(w) ? w : word(w)))
    .join('')
}

export function hasHangul(text: string): boolean {
  return /[가-힣]/.test(text)
}
