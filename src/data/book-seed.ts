/**
 * 藏书阁种子数据：把档案 8.12 节的实拍书单与逐本找到的阅读入口合成为可编辑的 Book[]。
 * 一旦用户在界面上增删改，booksSeeded 置位，这份种子不再自动回填。
 */
import type { Book } from '@/types'
import rawBooks from './books.json'
import resources from './books-resources.json'
import { bookCategory } from '@/lib/bookCategory'

interface SeedGroup { name: string; books: { title: string; author: string }[] }
const data = rawBooks as { groups: SeedGroup[] }
const resMap = (resources as { items: Record<string, { url: string; source: string; note: string; verified: boolean; internal?: boolean }> }).items

/** 稳定 id：用书名拼音无关的哈希，保证种子每次生成 id 一致 */
function seedId(title: string): string {
  let h = 0
  for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) | 0
  return `book-${(h >>> 0).toString(36)}`
}

export function createSeedBooks(): Book[] {
  const out: Book[] = []
  for (const group of data.groups) {
    for (const b of group.books) {
      const r = resMap[b.title]
      const book: Book = {
        id: seedId(b.title),
        title: b.title,
        author: b.author,
        category: bookCategory(group.name),
        url: r?.url ?? '',
        source: r?.source ?? '',
        note: r?.note ?? '',
        verified: r?.verified ?? false,
      }
      if (r?.internal) book.internal = true
      out.push(book)
    }
  }
  return out
}
