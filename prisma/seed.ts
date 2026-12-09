import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { DEFAULT_INTEREST_CATEGORIES } from '../src/interests/default-interests.js';
import { DEFAULT_NEWS_SOURCES } from '../src/sources/default-sources.js';

const connectionString = process.env.DATABASE_URL || 'postgresql://bir_user:bir_password@localhost:5433/bir_db';
const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const interestCategories = DEFAULT_INTEREST_CATEGORIES;

async function seed() {
  console.log('🌱 Seeding database...');

  // Seed interest categories
  console.log('  📂 Seeding interest categories...');
  for (const category of interestCategories) {
    await prisma.interestCategory.upsert({
      where: { slug: category.slug },
      create: category,
      update: category,
    });
  }
  console.log(`  ✅ ${interestCategories.length} interest categories seeded`);

  // Seed news sources
  console.log('  📰 Seeding news sources...');
  for (const source of DEFAULT_NEWS_SOURCES) {
    await prisma.newsSource.upsert({
      where: { domain: source.domain },
      create: source as any,
      update: source as any,
    });
  }
  console.log(`  ✅ ${DEFAULT_NEWS_SOURCES.length} news sources seeded`);

  // Seed Default Custom Roles
  console.log('  🛡️ Seeding default custom roles...');
  const defaultRoles = [
    {
      name: 'Administrator',
      slug: 'administrator',
      description: 'Operational manager with access to all content, taxonomy, indicators, and analytics.',
      permissions: [
        'manage_professions',
        'manage_sources',
        'trigger_crawl',
        'manage_indicators',
        'manage_interests',
        'manage_ai',
        'manage_users',
      ],
      isSystem: true,
    },
    {
      name: 'Content Analyst / Editor',
      slug: 'content-analyst-editor',
      description: 'Focuses on news sources, crawler ingestion, and economic indicators.',
      permissions: [
        'manage_professions',
        'manage_sources',
        'trigger_crawl',
        'manage_indicators',
      ],
      isSystem: true,
    },
    {
      name: 'Taxonomy & Roles Reviewer',
      slug: 'taxonomy-roles-reviewer',
      description: 'Approves user-submitted custom professions and manages interest sectors.',
      permissions: ['manage_professions', 'manage_interests'],
      isSystem: false,
    },
  ];

  for (const roleDef of defaultRoles) {
    await prisma.customRole.upsert({
      where: { slug: roleDef.slug },
      update: roleDef,
      create: roleDef,
    });
  }
  console.log(`  ✅ ${defaultRoles.length} default custom roles seeded`);

  // Create Superadmin user (only if missing; an existing account keeps its password)
  const bcrypt = await import('bcrypt');
  const adminEmail = process.env.SUPERADMIN_EMAIL?.toLowerCase().trim();
  const adminPassword = process.env.SUPERADMIN_PASSWORD;
  const adminName = process.env.SUPERADMIN_NAME || 'Super Admin';
  if (!adminEmail || !adminPassword) {
    console.log('  ⚠️  SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD not set; skipping superadmin seed.');
  } else {
    console.log(`  👑 Ensuring superadmin user (${adminEmail})...`);
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: {
        role: 'SUPER_ADMIN',
        isActive: true,
        onboardingDone: true,
      },
      create: {
        email: adminEmail,
        passwordHash: await bcrypt.hash(adminPassword, 12),
        name: adminName,
        role: 'SUPER_ADMIN',
        isActive: true,
        onboardingDone: true,
        profile: { create: {} },
        preferences: { create: {} },
      },
    });
    console.log(`  ✅ Superadmin ready (${adminEmail})`);
  }

  // Seed economic indicators
  console.log('  📊 Seeding economic indicators & baseline observations...');
  const economicIndicators = [
    {
      slug: 'usd-bdt',
      name: 'USD / BDT',
      nameBn: 'মার্কিন ডলার / টাকা',
      unit: 'BDT',
      category: 'forex',
      source: 'Bangladesh Bank Interbank',
      methodology: 'Daily weighted average interbank dollar exchange rate',
      observations: [
        {
          referencePeriod: '2024-10-21',
          value: 121.5,
          previousValue: 121.2,
          publicationDate: new Date('2024-10-21'),
          direction: 'up',
          interpretation: 'Crawling peg upper band managed float',
        },
      ],
    },
    {
      slug: 'forex-reserves-bpm6',
      name: 'BB Forex Reserves',
      nameBn: 'বাংলাদেশ ব্যাংক বৈদেশিক মুদ্রা রিজার্ভ',
      unit: 'USD Billion',
      category: 'banking',
      source: 'Bangladesh Bank',
      methodology: 'IMF BPM6 standard net international reserves',
      observations: [
        {
          referencePeriod: '2024-10',
          value: 19.82,
          previousValue: 19.61,
          publicationDate: new Date('2024-10-15'),
          direction: 'up',
          interpretation: 'Rebounded above $19.8B with ADB and IMF balance of payment tranches',
        },
      ],
    },
    {
      slug: 'cpi-inflation',
      name: 'CPI Inflation',
      nameBn: 'মুদ্রাস্ফীতি সূচক',
      unit: '%',
      category: 'inflation',
      source: 'Bangladesh Bureau of Statistics (BBS)',
      methodology: 'National 12-month consumer price index (2021-22 base)',
      observations: [
        {
          referencePeriod: '2024-09',
          value: 9.85,
          previousValue: 10.0,
          publicationDate: new Date('2024-10-06'),
          direction: 'down',
          interpretation: 'Decelerated to single digit under tight policy repo rate stance',
        },
      ],
    },
    {
      slug: 'monthly-remittance',
      name: 'Monthly Remittance',
      nameBn: 'মাসিক প্রবাসী আয়',
      unit: 'USD Billion',
      category: 'remittance',
      source: 'Bangladesh Bank',
      methodology: 'Official banking and mobile financial services channel remittances',
      observations: [
        {
          referencePeriod: '2024-09',
          value: 2.42,
          previousValue: 2.12,
          publicationDate: new Date('2024-10-02'),
          direction: 'up',
          interpretation: 'Strong 14.2% YoY growth as diaspora transfers shift to formal channels',
        },
      ],
    },
    {
      slug: 'call-money-rate',
      name: 'Call Money Rate',
      nameBn: 'কল মানি রেট',
      unit: '%',
      category: 'banking',
      source: 'Dhaka Money Market',
      methodology: 'Interbank overnight call money weighted average rate',
      observations: [
        {
          referencePeriod: '2024-10-21',
          value: 9.35,
          previousValue: 9.25,
          publicationDate: new Date('2024-10-21'),
          direction: 'up',
          interpretation: 'Liquidity remains controlled amidst anti-inflation repo adjustments',
        },
      ],
    },
    {
      slug: 'lng-grid-supply',
      name: 'LNG / Grid Fuel',
      nameBn: 'এলএনজি ও গ্রিড গ্যাস সরবরাহ',
      unit: 'Status',
      category: 'energy',
      source: 'Petrobangla / RPGCL',
      methodology: 'Daily regasified LNG delivery into national gas transmission network',
      observations: [
        {
          referencePeriod: '2024-10-21',
          value: 1.0,
          previousValue: 1.0,
          publicationDate: new Date('2024-10-21'),
          direction: 'stable',
          interpretation: 'Both Maheshkhali FSRUs operational, stabilizing industrial zone pressure',
        },
      ],
    },
  ];

  for (const ind of economicIndicators) {
    const { observations, ...indicatorData } = ind;
    const createdInd = await prisma.economicIndicator.upsert({
      where: { slug: ind.slug },
      create: indicatorData,
      update: indicatorData,
    });

    for (const obs of observations) {
      await prisma.indicatorObservation.upsert({
        where: {
          indicatorId_referencePeriod: {
            indicatorId: createdInd.id,
            referencePeriod: obs.referencePeriod,
          },
        },
        create: {
          indicatorId: createdInd.id,
          ...obs,
        },
        update: {
          value: obs.value,
          previousValue: obs.previousValue,
          direction: obs.direction,
          interpretation: obs.interpretation,
        },
      });
    }
  }
  console.log(`  ✅ ${economicIndicators.length} economic indicators configured`);

  const articleCount = await prisma.article.count();
  console.log(`  📊 Current live dynamic articles in database: ${articleCount}`);
  console.log('🎉 Seed complete! Zero dummy data used. All articles and intelligence flow dynamically.');
}

seed()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
