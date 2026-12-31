import { expect, it } from 'vitest'
import { wrap } from './exportPng'

it('breaks the credits at their spaces, and lets a word too long stand alone', () => {
  const widthOf = (s: string) => s.length
  expect(wrap('aa bb cc dd', 5, widthOf)).toEqual(['aa bb', 'cc dd'])
  expect(wrap('aaaaaaaa b', 5, widthOf)).toEqual(['aaaaaaaa', 'b'])
  expect(wrap('', 5, widthOf)).toEqual([''])
})
