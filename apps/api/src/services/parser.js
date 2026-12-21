import { stripHtml, truncate } from '../utils/text.js';

function pickTag(block, tag) {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  if (!m) return '';
  return stripHtml(m[1].replace('<![CDATA[','').replace(']]>','')).trim();
}

function pickAtomLink(block) {
  const m = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*\/?>(?:<\/link>)?/i) || block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
  return m ? stripHtml(m[1]).trim() : '';
}

export function parseFeed(xmlText, sourceUrl) {
  const xml = String(xmlText || '');
  const items = [];
  const isAtom = /<feed[\s>]/i.test(xml);
  const blocks = xml.match(isAtom ? /<entry[\s\S]*?<\/entry>/gi : /<item[\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    const title = pickTag(block, 'title');
    const link = isAtom ? pickAtomLink(block) : (pickTag(block, 'link') || pickAtomLink(block));
    const description = pickTag(block, 'description') || pickTag(block, 'summary') || pickTag(block, 'content');
    const pubDate = pickTag(block, 'pubDate') || pickTag(block, 'published') || pickTag(block, 'updated') || pickTag(block, 'dc:date');
    const guid = pickTag(block, 'guid') || pickTag(block, 'id');
    const author = pickTag(block, 'author') || pickTag(block, 'dc:creator');
    const category = pickTag(block, 'category');
    if (!title && !link) continue;
    items.push({
      title: truncate(title, 300),
      url: link,
      description: truncate(description, 1000),
      publishedAt: pubDate ? new Date(pubDate).toISOString() : null,
      externalId: guid || null,
      author: author || null,
      categoryHint: category || null,
      raw: { sourceUrl }
    });
  }
  return items;
}
