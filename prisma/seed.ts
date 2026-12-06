import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';

const connectionString = process.env.DATABASE_URL || 'postgresql://bir_user:bir_password@localhost:5433/bir_db';
const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const interestCategories = [
  { slug: 'politics-governance', nameEn: 'Bangladesh Politics & Governance', nameBn: 'বাংলাদেশ রাজনীতি ও শাসন', icon: '🏛️', sortOrder: 1 },
  { slug: 'economy-inflation', nameEn: 'Economy & Inflation', nameBn: 'অর্থনীতি ও মুদ্রাস্ফীতি', icon: '📈', sortOrder: 2 },
  { slug: 'banking-finance', nameEn: 'Banking & Finance', nameBn: 'ব্যাংকিং ও অর্থায়ন', icon: '🏦', sortOrder: 3 },
  { slug: 'forex-remittance', nameEn: 'Foreign Exchange & Remittance', nameBn: 'বৈদেশিক মুদ্রা ও রেমিট্যান্স', icon: '💱', sortOrder: 4 },
  { slug: 'jobs-recruitment', nameEn: 'Jobs & Recruitment', nameBn: 'চাকরি ও নিয়োগ', icon: '💼', sortOrder: 5 },
  { slug: 'salary-payscale', nameEn: 'Salary, Pay Scales & Pensions', nameBn: 'বেতন, বেতন স্কেল ও পেনশন', icon: '💰', sortOrder: 6 },
  { slug: 'software-engineering', nameEn: 'Software Engineering & Web Development', nameBn: 'সফটওয়্যার ইঞ্জিনিয়ারিং ও ওয়েব ডেভেলপমেন্ট', icon: '💻', sortOrder: 7 },
  { slug: 'ai-automation', nameEn: 'Artificial Intelligence & Automation', nameBn: 'কৃত্রিম বুদ্ধিমত্তা ও অটোমেশন', icon: '🤖', sortOrder: 8 },
  { slug: 'tech-startups', nameEn: 'Technology & Startups', nameBn: 'প্রযুক্তি ও স্টার্টআপ', icon: '🚀', sortOrder: 9 },
  { slug: 'entrepreneurship', nameEn: 'Entrepreneurship & Business', nameBn: 'উদ্যোক্তা ও ব্যবসা', icon: '🏢', sortOrder: 10 },
  { slug: 'manufacturing', nameEn: 'Manufacturing & Industrial Investment', nameBn: 'উৎপাদন ও শিল্প বিনিয়োগ', icon: '🏭', sortOrder: 11 },
  { slug: 'logistics-freight', nameEn: 'Logistics, Freight, Ports & Supply Chains', nameBn: 'লজিস্টিকস, মালবাহী, বন্দর ও সরবরাহ শৃঙ্খল', icon: '🚛', sortOrder: 12 },
  { slug: 'energy-fuel', nameEn: 'Energy, Fuel & Electricity', nameBn: 'জ্বালানি, তেল ও বিদ্যুৎ', icon: '⚡', sortOrder: 13 },
  { slug: 'imports-exports', nameEn: 'Imports, Exports & International Trade', nameBn: 'আমদানি, রপ্তানি ও আন্তর্জাতিক বাণিজ্য', icon: '🌐', sortOrder: 14 },
  { slug: 'investment', nameEn: 'Investment Opportunities', nameBn: 'বিনিয়োগ সুযোগ', icon: '📊', sortOrder: 15 },
  { slug: 'food-agriculture', nameEn: 'Food, Agriculture & Commodities', nameBn: 'খাদ্য, কৃষি ও পণ্য', icon: '🌾', sortOrder: 16 },
  { slug: 'global-affairs', nameEn: 'Global Affairs', nameBn: 'বৈশ্বিক বিষয়াবলী', icon: '🌍', sortOrder: 17 },
  { slug: 'india-bangladesh', nameEn: 'India–Bangladesh Relations', nameBn: 'ভারত-বাংলাদেশ সম্পর্ক', icon: '🤝', sortOrder: 18 },
  { slug: 'infrastructure', nameEn: 'Infrastructure & Transportation', nameBn: 'অবকাঠামো ও পরিবহন', icon: '🛣️', sortOrder: 19 },
  { slug: 'healthcare', nameEn: 'Healthcare & Public Health', nameBn: 'স্বাস্থ্যসেবা ও জনস্বাস্থ্য', icon: '🏥', sortOrder: 20 },
  { slug: 'education', nameEn: 'Education & Professional Skills', nameBn: 'শিক্ষা ও পেশাগত দক্ষতা', icon: '🎓', sortOrder: 21 },
  { slug: 'culture-society', nameEn: 'Culture, Film, Literature & Society', nameBn: 'সংস্কৃতি, চলচ্চিত্র, সাহিত্য ও সমাজ', icon: '🎭', sortOrder: 22 },
  { slug: 'sports', nameEn: 'Sports & Athletics', nameBn: 'খেলাধুলা ও অ্যাথলেটিকস', icon: '⚽', sortOrder: 23, description: 'Cricket, football, international tournaments, and Bangladesh sports' },
];

const newsSources = [
  {
    name: 'The Daily Star',
    domain: 'thedailystar.net',
    country: 'BD',
    language: 'en',
    category: 'NEWSPAPER',
    topicCoverage: ['politics-governance', 'economy-inflation', 'banking-finance', 'jobs-recruitment', 'sports'],
    reliabilityRating: 82,
    reliabilityNotes: 'Major English-language daily. Generally reliable reporting with editorial standards.',
    ingestionMethod: 'RSS',
    feedUrl: 'https://www.thedailystar.net/top-news/rss.xml',
    isEnabled: true,
    fetchIntervalMins: 30,
  },
  {
    name: 'The Daily Star (Sports)',
    domain: 'thedailystar.net/sports',
    country: 'BD',
    language: 'en',
    category: 'NEWSPAPER',
    topicCoverage: ['sports'],
    reliabilityRating: 82,
    reliabilityNotes: 'Dedicated sports desk covering Bangladesh cricket, football, and international sports.',
    ingestionMethod: 'RSS',
    feedUrl: 'https://www.thedailystar.net/sports/rss.xml',
    isEnabled: true,
    fetchIntervalMins: 30,
  },
  {
    name: 'The Business Standard',
    domain: 'tbsnews.net',
    country: 'BD',
    language: 'en',
    category: 'NEWSPAPER',
    topicCoverage: ['economy-inflation', 'banking-finance', 'entrepreneurship', 'investment'],
    reliabilityRating: 80,
    reliabilityNotes: 'Business-focused daily. Good financial and economic coverage.',
    ingestionMethod: 'RSS',
    feedUrl: 'https://www.tbsnews.net/rss.xml',
    isEnabled: true,
    fetchIntervalMins: 30,
  },
  {
    name: 'The Business Standard (Sports)',
    domain: 'tbsnews.net/sports',
    country: 'BD',
    language: 'en',
    category: 'NEWSPAPER',
    topicCoverage: ['sports'],
    reliabilityRating: 80,
    reliabilityNotes: 'Sports desk covering domestic and global tournaments.',
    ingestionMethod: 'RSS',
    feedUrl: 'https://www.tbsnews.net/sports/rss.xml',
    isEnabled: true,
    fetchIntervalMins: 30,
  },
  {
    name: 'The Business Standard (Economy)',
    domain: 'tbsnews.net/economy',
    country: 'BD',
    language: 'en',
    category: 'NEWSPAPER',
    topicCoverage: ['economy-inflation', 'banking-finance', 'forex-remittance'],
    reliabilityRating: 82,
    reliabilityNotes: 'Economy and macroeconomic focus reporting.',
    ingestionMethod: 'RSS',
    feedUrl: 'https://www.tbsnews.net/economy/rss.xml',
    isEnabled: true,
    fetchIntervalMins: 30,
  },
  {
    name: 'Dhaka Tribune',
    domain: 'dhakatribune.com',
    country: 'BD',
    language: 'en',
    category: 'NEWSPAPER',
    topicCoverage: ['politics-governance', 'economy-inflation', 'global-affairs', 'sports'],
    reliabilityRating: 78,
    reliabilityNotes: 'English-language daily. Broad coverage of national affairs.',
    ingestionMethod: 'RSS',
    feedUrl: 'https://www.dhakatribune.com/feed/',
    isEnabled: true,
    fetchIntervalMins: 30,
  },
  {
    name: 'Prothom Alo (English)',
    domain: 'en.prothomalo.com',
    country: 'BD',
    language: 'en',
    category: 'NEWSPAPER',
    topicCoverage: ['politics-governance', 'economy-inflation', 'jobs-recruitment', 'education', 'sports'],
    reliabilityRating: 84,
    reliabilityNotes: 'Largest Bangladesh news organisation English edition. Comprehensive coverage.',
    ingestionMethod: 'RSS',
    feedUrl: 'https://en.prothomalo.com/stories.rss',
    isEnabled: true,
    fetchIntervalMins: 30,
  },
  {
    name: 'Prothom Alo (Bangla)',
    domain: 'prothomalo.com',
    country: 'BD',
    language: 'bn',
    category: 'NEWSPAPER',
    topicCoverage: ['politics-governance', 'economy-inflation', 'sports', 'culture-society'],
    reliabilityRating: 84,
    reliabilityNotes: 'Premier Bengali newspaper in Bangladesh.',
    ingestionMethod: 'RSS',
    feedUrl: 'https://www.prothomalo.com/feed',
    isEnabled: true,
    fetchIntervalMins: 30,
  },
  {
    name: 'Daily Samakal',
    domain: 'samakal.com',
    country: 'BD',
    language: 'bn',
    category: 'NEWSPAPER',
    topicCoverage: ['politics-governance', 'economy-inflation', 'sports', 'culture-society'],
    reliabilityRating: 78,
    reliabilityNotes: 'Leading national Bangla daily known for investigative reporting and sports coverage.',
    ingestionMethod: 'RSS',
    feedUrl: 'https://samakal.com/rss',
    isEnabled: true,
    fetchIntervalMins: 30,
  },
  {
    name: 'Jago News 24',
    domain: 'jagonews24.com',
    country: 'BD',
    language: 'bn',
    category: 'NEWSPAPER',
    topicCoverage: ['politics-governance', 'sports', 'economy-inflation', 'jobs-recruitment'],
    reliabilityRating: 76,
    reliabilityNotes: 'Major 24/7 digital news portal with high frequency national and sports reporting.',
    ingestionMethod: 'RSS',
    feedUrl: 'https://www.jagonews24.com/rss/rss.xml',
    isEnabled: true,
    fetchIntervalMins: 30,
  },
  {
    name: 'Channel i Online',
    domain: 'channelionline.com',
    country: 'BD',
    language: 'bn',
    category: 'NEWSPAPER',
    topicCoverage: ['politics-governance', 'culture-society', 'sports', 'education'],
    reliabilityRating: 77,
    reliabilityNotes: 'Digital news portal of leading television network Channel i.',
    ingestionMethod: 'RSS',
    feedUrl: 'https://www.channelionline.com/feed/',
    isEnabled: true,
    fetchIntervalMins: 30,
  },
  {
    name: 'Financial Express Bangladesh',
    domain: 'thefinancialexpress.com.bd',
    country: 'BD',
    language: 'en',
    category: 'NEWSPAPER',
    topicCoverage: ['economy-inflation', 'banking-finance', 'imports-exports', 'investment'],
    reliabilityRating: 80,
    reliabilityNotes: 'Financial daily. Strong economic and trade coverage.',
    ingestionMethod: 'MANUAL',
    feedUrl: null,
    isEnabled: false,
    fetchIntervalMins: 30,
  },
  {
    name: 'Bangladesh Bank',
    domain: 'bb.org.bd',
    country: 'BD',
    language: 'en',
    category: 'CENTRAL_BANK',
    topicCoverage: ['banking-finance', 'forex-remittance', 'economy-inflation'],
    reliabilityRating: 95,
    reliabilityNotes: 'Official central bank. Primary source for monetary policy and financial statistics.',
    ingestionMethod: 'MANUAL',
    isEnabled: false,
    fetchIntervalMins: 1440,
    accessNotes: 'Requires manual data extraction from published reports and circulars.',
  },
  {
    name: 'Bangladesh Bureau of Statistics',
    domain: 'bbs.gov.bd',
    country: 'BD',
    language: 'en',
    category: 'STATISTICS',
    topicCoverage: ['economy-inflation', 'food-agriculture', 'jobs-recruitment'],
    reliabilityRating: 90,
    reliabilityNotes: 'Official statistics agency. Primary source for GDP, inflation, and demographic data.',
    ingestionMethod: 'MANUAL',
    isEnabled: false,
    fetchIntervalMins: 1440,
    accessNotes: 'Statistics available as downloadable reports.',
  },
  {
    name: 'Reuters',
    domain: 'reuters.com',
    country: 'US',
    language: 'en',
    category: 'WIRE_SERVICE',
    topicCoverage: ['global-affairs', 'economy-inflation', 'energy-fuel'],
    reliabilityRating: 90,
    reliabilityNotes: 'Major international wire service. High editorial standards.',
    ingestionMethod: 'API',
    isEnabled: false,
    fetchIntervalMins: 60,
    accessNotes: 'Requires licensed API access.',
  },
  {
    name: 'World Bank',
    domain: 'worldbank.org',
    country: 'US',
    language: 'en',
    category: 'INTERNATIONAL_ORG',
    topicCoverage: ['economy-inflation', 'investment', 'infrastructure', 'education'],
    reliabilityRating: 92,
    reliabilityNotes: 'International financial institution. High-quality research and data.',
    ingestionMethod: 'API',
    isEnabled: false,
    fetchIntervalMins: 1440,
    accessNotes: 'Open data API available.',
  },
];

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
  for (const source of newsSources) {
    await prisma.newsSource.upsert({
      where: { domain: source.domain },
      create: source as any,
      update: source as any,
    });
  }
  console.log(`  ✅ ${newsSources.length} news sources seeded`);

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

  // Create Superadmin user
  const bcrypt = await import('bcrypt');
  const adminEmail = (process.env.SUPERADMIN_EMAIL || 'admin@bir.local').toLowerCase().trim();
  const adminPassword = process.env.SUPERADMIN_PASSWORD || 'admin123456';
  const adminName = process.env.SUPERADMIN_NAME || 'Super Admin';
  console.log(`  👑 Creating superadmin user (${adminEmail})...`);
  const passwordHash = await bcrypt.hash(adminPassword, 12);
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      passwordHash,
      name: adminName,
      role: 'SUPER_ADMIN',
      isActive: true,
      onboardingDone: true,
    },
    create: {
      email: adminEmail,
      passwordHash,
      name: adminName,
      role: 'SUPER_ADMIN',
      isActive: true,
      onboardingDone: true,
      profile: { create: {} },
      preferences: { create: {} },
    },
  });
  console.log(`  ✅ Superadmin created (${adminEmail} / ${adminPassword})`);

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
