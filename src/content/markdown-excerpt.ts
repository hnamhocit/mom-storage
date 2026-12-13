export function markdownExcerpt(markdown: string): string {
  return markdown
    .replace(/::archive-card\{([^}]*)\}/g, (_directive, attributes: string) => {
      const title = attributes.match(/(?:^|\s)title="((?:\\.|[^"])*)"/)?.[1]
      return title ? title.replace(/\\"/g, '"') : ''
    })
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+|\d+\.\s+|[-*+]\s+\[[ xX]\]\s+)/gm, '')
    .replace(/[*_~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
