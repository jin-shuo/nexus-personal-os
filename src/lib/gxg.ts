import rawPages from '@/data/gxg/pages.json'

/** 由 scripts 一次性从玄学知识库静态站抽取的结构化内容，只读，不进 localStorage */
export interface GxgCard {
  type: 'card' | 'entry'
  tag: string
  title: string
  paras: string[]
  dossiers: { label: string; text: string }[]
  icon: string
  more: string
  href: string
}
export interface GxgThread {
  type: 'thread'
  title: string
  lines: { tag: string; text: string }[]
  action: string
}
export interface GxgRule {
  type: 'rule'
  num: string
  title: string
  desc: string
}
export type GxgBlock =
  | { type: 'grid'; cols: number; items: GxgBlock[] }
  | GxgCard | GxgThread | GxgRule
  | { type: 'table'; head: string[]; rows: string[][] }
  | { type: 'palaces'; items: { gua: string; name: string; key: string; body: string; jd: string }[] }
  | { type: 'rules'; items: GxgRule[] }
  | { type: 'figure'; src: string; caption: string }
  | { type: 'quote'; text: string; src: string }
  | { type: 'poem'; html: string }
  | { type: 'note'; tone: string; label: string; html: string }
  | { type: 'dossier'; items: { label: string; text: string }[] }

export interface GxgSection {
  kicker: string
  title: string
  desc: string
  blocks: GxgBlock[]
}
export interface GxgPage {
  key: string
  label: string
  title: string
  h1: string
  sub: string
  crumb: string
  sections: GxgSection[]
  footer: string
}

export const gxgPages = rawPages as unknown as GxgPage[]

export function gxgHrefKey(href: string): string {
  return href.replace(/\.html$/, '')
}
