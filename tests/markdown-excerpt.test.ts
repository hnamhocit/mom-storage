import { describe, expect, it } from 'vitest'
import { markdownExcerpt } from '../src/content/markdown-excerpt'

describe('markdownExcerpt', () => {
  it('shows a rich link card title instead of its serialization attributes', () => {
    expect(markdownExcerpt('::archive-card{mode="bookmark" url="https://youtu.be/abc" title="Bài hát mẹ thích" author="Kênh"}'))
      .toBe('Bài hát mẹ thích')
  })

  it('keeps Vietnamese prose and readable link text', () => {
    expect(markdownExcerpt('## Ghi chú\n\nMón **gà kho** và [rau luộc](https://example.org).'))
      .toBe('Ghi chú Món gà kho và rau luộc.')
  })
})
