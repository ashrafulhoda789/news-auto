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

function extractImageFromBlock(block, baseUrl) {
  // 1. media:content
  let m = block.match(/<media:content[^>]*url=["']([^"']+)["'][^>]*\/?>/i);
  if (m) return m[1];
  // 2. media:thumbnail
  m = block.match(/<media:thumbnail[^>]*url=["']([^"']+)["'][^>]*\/?>/i);
  if (m) return m[1];
  // 3. enclosure with image MIME type
  m = block.match(/<enclosure[^>]*type=["']image\/[^"']*["'][^>]*url=["']([^"']+)["'][^>]*\/?>/i);
  if (m) return m[1];
  // 4. enclosure with url attribute (any type, check if looks like image)
  m = block.match(/<enclosure[^>]*url=["']([^"']+)["'][^>]*\/?>/i);
  if (m) {
    const url = m[1];
    if (/\.(jpg|jpeg|png|gif|webp|avif)(\?|$)/i.test(url)) return url;
  }
  // 5. First  src in content:encoded / description
  const contentBlocks = block.match(/<(content:encoded|description)[\s\S]*?<\/(content:encoded|description)>/gi);
  if (contentBlocks) {
    for (const cb of contentBlocks) {
      const imgM = cb.match(/<img[^>]+src=["']([^"']+)["'][^>]*\/?>/i);
      if (imgM) return imgM[1];
    }
  }
  return null;
}

function isValidImageUrl(url, baseUrl) {
  if (!url) return null;
  if (url.startsWith('data:')) return null;
  if (url.startsWith('javascript:')) return null;
  try {
    const u = new URL(url, baseUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    // Reject common tracking pixels / 1x1 images
    const path = u.pathname.toLowerCase();
    if (path.includes('1x1') || path.includes('tracking') || path.includes('pixel')) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function extractHead(html) {
  const m = html.match(/<head[\s\S]*?<\/head>/i);
  return m ? m[0] : '';
}

function metaAttrRegex(name) {
  // property/name/itemprop="og:image" content="URL"  OR  content="URL" property/name/itemprop="og:image"
  const attr = `(?:property|name|itemprop)`;
  return new RegExp(
    `<meta[^>]*\\b${attr}\\s*=\\s*["']${name}["'][^>]*\\bcontent\\s*=\\s*["']([^"']+)["']` +
    '|' +
    `<meta[^>]*\\bcontent\\s*=\\s*["']([^"']+)["'][^>]*\\b${attr}\\s*=\\s*["']${name}["']`,
    'i'
  );
}

export function extractImageFromHtmlMeta(html, baseUrl) {
  const head = extractHead(html);
  if (!head) return null;

  // property/name-based: og:image, og:image:secure_url, twitter:image
  const namedCandidates = ['og:image', 'og:image:secure_url', 'twitter:image'];
  for (const name of namedCandidates) {
    const re = metaAttrRegex(name);
    const m = head.match(re);
    if (m) {
      const content = m[1] !== undefined ? m[1] : m[2];
      if (content) {
        const resolved = isValidImageUrl(content, baseUrl);
        if (resolved) return resolved;
      }
    }
  }

  // itemprop="image"
  const itempropRe = new RegExp(
    `<meta[^>]*\\bitemprop\\s*=\\s*["']image["'][^>]*\\bcontent\\s*=\\s*["']([^"']+)["']` +
    '|' +
    `<meta[^>]*\\bcontent\\s*=\\s*["']([^"']+)["'][^>]*\\bitemprop\\s*=\\s*["']image["']`,
    'i'
  );
  const m = head.match(itempropRe);
  if (m) {
    const content = m[1] !== undefined ? m[1] : m[2];
    if (content) {
      const resolved = isValidImageUrl(content, baseUrl);
      if (resolved) return resolved;
    }
  }

  return null;
}

export { isValidImageUrl };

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

    let imageUrl = null;
    const rawImage = extractImageFromBlock(block, sourceUrl);
    if (rawImage) {
      imageUrl = isValidImageUrl(rawImage, sourceUrl);
    }

    items.push({
      title: truncate(title, 300),
      url: link,
      description: truncate(description, 1000),
      publishedAt: pubDate ? new Date(pubDate).toISOString() : null,
      externalId: guid || null,
      author: author || null,
      categoryHint: category || null,
      imageUrl: imageUrl || null,
      raw: { sourceUrl }
    });
  }
  return items;
}
