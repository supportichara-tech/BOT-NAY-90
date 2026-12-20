// Minimal text theme builder used by plugins
export const theme = {
  build(items = []) {
    return items
      .map((i) => {
        switch (i.type) {
          case 'title': return `*${i.text}*`;
          case 'subtitle': return `_${i.text}_`;
          case 'divider': return '━━━━━━━━━━━━━━';
          case 'info': return `${i.label}: ${i.value}`;
          case 'warning': return `⚠️ ${i.text}`;
          default: return i.text ?? '';
        }
      })
      .join('\n');
  },
};
