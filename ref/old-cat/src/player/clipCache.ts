// 클립을 미리 받아 두는 작은 저장소. 영상 파일을 통째로 받아 blob 주소로 넘기면
// 다음 클립이 바로 시작된다 (iPhone Safari도 같음). 최근 것만 남기고 오래된 것은 지운다.

import { clipUrl } from '../data/clips'

const MAX = 18

interface Entry {
  url: Promise<string>
  objectUrl?: string
  used: number
}

export class ClipCache {
  private map = new Map<string, Entry>()
  private inUse = new Set<string>()
  private tick = 0

  /** blob 주소로 영상을 못 읽는 브라우저면 false로 바뀌고, 그 뒤로는 파일 주소를 바로 쓴다 */
  useBlob = true

  /** blob 영상이 실패했을 때 부른다 */
  disableBlob() {
    if (!this.useBlob) return
    this.useBlob = false
    for (const e of this.map.values()) if (e.objectUrl) URL.revokeObjectURL(e.objectUrl)
    this.map.clear()
  }

  get(id: string): Promise<string> {
    if (!this.useBlob) return Promise.resolve(clipUrl(id))
    let e = this.map.get(id)
    if (!e) {
      const entry: Entry = { used: 0, url: Promise.resolve('') }
      entry.url = fetch(clipUrl(id))
        .then((r) => {
          if (!r.ok) throw new Error(`clip ${id}: ${r.status}`)
          return r.arrayBuffer()
        })
        .then((buf) => {
          // Safari는 형식이 적힌 blob이어야 영상으로 읽는다
          entry.objectUrl = URL.createObjectURL(new Blob([buf], { type: 'video/mp4' }))
          return entry.objectUrl
        })
        .catch((err) => {
          this.map.delete(id)
          throw err
        })
      e = entry
      this.map.set(id, e)
      this.evict()
    }
    e.used = ++this.tick
    return e.url
  }

  /** 받아 두기만 (실패해도 조용히) */
  prefetch(id: string) {
    if (!this.useBlob) {
      // 브라우저 캐시라도 데워 둔다
      fetch(clipUrl(id)).catch(() => {})
      return
    }
    this.get(id).catch(() => {})
  }

  /** 지금 재생 중인 클립은 지우지 않는다 */
  setInUse(ids: string[]) {
    this.inUse = new Set(ids)
  }

  private evict() {
    if (this.map.size <= MAX) return
    const old = [...this.map.entries()].filter(([id, e]) => !this.inUse.has(id) && e.objectUrl).sort((a, b) => a[1].used - b[1].used)
    while (this.map.size > MAX && old.length) {
      const [id, e] = old.shift()!
      if (e.objectUrl) URL.revokeObjectURL(e.objectUrl)
      this.map.delete(id)
    }
  }
}
