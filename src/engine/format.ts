export function stripSectionNumberPrefix(title: string): string {
  return title.replace(/^\s*\d+[.．]\d+(?:[.．]\d+)*(?:[.．、:：])?\s*/, '');
}

export function formatSectionHeading(chapterOrder: number, sectionOrder: number, title: string): string {
  return `${chapterOrder}.${sectionOrder} ${stripSectionNumberPrefix(title)}`;
}

export function estimateDisplayWidth(text: string): number {
  return Array.from(text).reduce((width, character) => {
    if (/\p{Mark}/u.test(character)) return width;
    return width + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe6f\uff01-\uff60\uffe0-\uffe6\u{20000}-\u{3fffd}]/u.test(character) ? 2 : 1);
  }, 0);
}
