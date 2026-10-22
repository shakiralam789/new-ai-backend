import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://bir_user:bir_password@localhost:5433/bir_db',
});
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function extractOgImage(url: string, domain: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const html = await res.text();

    const ogMatch =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
      html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);

    if (ogMatch && ogMatch[1]) {
      let img = ogMatch[1].trim().replace(/&amp;/g, '&');
      if (img.startsWith('//')) img = 'https:' + img;
      else if (img.startsWith('/')) img = 'https://' + domain + img;

      if (img.startsWith('http://') || img.startsWith('https://')) {
        return img;
      }
    }
  } catch {
    // Ignore timeout or fetch error
  }
  return null;
}

async function run() {
  console.log('🔍 Starting real news cover image extraction from article source pages...');
  const articles = await prisma.article.findMany({
    select: {
      id: true,
      canonicalUrl: true,
      title: true,
      imageUrl: true,
      source: { select: { domain: true, name: true } },
    },
  });

  console.log(`Found ${articles.length} total articles to evaluate.`);

  let realFound = 0;
  let cleared = 0;
  const batchSize = 10;

  for (let i = 0; i < articles.length; i += batchSize) {
    const batch = articles.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (art) => {
        const realImg = await extractOgImage(art.canonicalUrl, art.source.domain);
        if (realImg) {
          await prisma.article.update({
            where: { id: art.id },
            data: { imageUrl: realImg },
          });
          realFound++;
        } else {
          // If no real cover image exists on the source page, clear any placeholder/stock image
          await prisma.article.update({
            where: { id: art.id },
            data: { imageUrl: null },
          });
          cleared++;
        }
      }),
    );

    const processed = Math.min(i + batchSize, articles.length);
    console.log(`Progress: ${processed}/${articles.length} | Real cover images: ${realFound} | Without image: ${cleared}`);
  }

  console.log(`\n🎉 Complete! ${realFound} articles now have their 100% REAL news cover image!`);
  await pool.end();
}

run().catch((e) => {
  console.error('Fatal error:', e);
  process.exit(1);
});
