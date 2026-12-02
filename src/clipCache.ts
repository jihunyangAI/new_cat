// 클립을 통째로 받아 blob 주소로 튼다. Cloudflare Pages는 영상 나눠 받기(Range)에 응답하지 않아서,
// 파일 주소를 바로 주면 iPhone Safari가 영상을 틀지 못할 수 있다. 최근 것만 남기고 오래된 것은 지운다.

import { clipUrl } from './clips'

const MAX = 18

interface Entry {
  url: Promise<string>
  ready?: string
  used: number
}

export class ClipCache {
  private map = new Map<string, Entry>()
  private tick = 0
  /** blob 영상을 못 읽는 브라우저면 꺼지고, 그 뒤로는 파일 주소를 바로 쓴다 */
  private useBlob = true

  /** inUse: 지금 쓰고 있어서 지우면 안 되는 클립 */
  constructor(private inUse: () => (string | undefined)[]) {}

  disableBlob() {
    this.useBlob = false
  }

  /** 받아 둔 것이 있으면 바로 쓸 주소, 없으면 null */
  ready(id: string): string | null {
    if (!this.useBlob) return clipUrl(id)
    const e = this.map.get(id)
    if (e) e.used = ++this.tick
    return e?.ready ?? null
  }

  get(id: string): Promise<string> {
    if (!this.useBlob) return Promise.resolve(clipUrl(id))
    let e = this.map.get(id)
    if (!e) {
      const made: Entry = { used: 0, url: Promise.resolve('') }
      made.url = fetch(clipUrl(id))
        .then((r) => {
          if (!r.ok) throw new Error(`clip ${id}: ${r.status}`)
          return r.arrayBuffer()
        })
        .then((buf) => {
          // Safari는 형식이 적힌 blob이어야 영상으로 읽는다
          made.ready = URL.createObjectURL(new Blob([buf], { type: 'video/mp4' }))
          return made.ready
        })
        .catch((err) => {
          this.map.delete(id)
          throw err
        })
      e = made
      this.map.set(id, e)
      this.evict()
    }
    e.used = ++this.tick
    return e.url
  }

  private evict() {
    if (this.map.size <= MAX) return
    const keep = new Set(this.inUse())
    const old = [...this.map].filter(([id, e]) => e.ready && !keep.has(id)).sort((a, b) => a[1].used - b[1].used)
    while (this.map.size > MAX && old.length) {
      const [id, e] = old.shift()!
      URL.revokeObjectURL(e.ready!)
      this.map.delete(id)
    }
  }
}
