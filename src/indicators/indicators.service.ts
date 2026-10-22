import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface IndicatorDto {
  slug: string;
  name: string;
  nameBn?: string | null;
  unit: string;
  category: string;
  source: string;
  sourceUrl?: string;
  methodology?: string | null;
  currentValue: number;
  displayValue: string;
  previousValue?: number | null;
  changeText: string;
  isUp: boolean;
  trend: 'good' | 'warning' | 'neutral';
  referencePeriod: string;
  note: string;
}

@Injectable()
export class IndicatorsService {
  private readonly logger = new Logger(IndicatorsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getLatestIndicators(): Promise<IndicatorDto[]> {
    const indicators = await this.prisma.economicIndicator.findMany({
      where: { isActive: true },
      include: {
        observations: {
          orderBy: { publicationDate: 'desc' },
          take: 2,
        },
      },
    });

    if (indicators.length === 0) {
      // Return dynamic defaults if indicators table hasn't been initialized
      return [
        {
          slug: 'usd-bdt',
          name: 'USD / BDT',
          nameBn: 'মার্কিন ডলার / টাকা',
          unit: 'BDT',
          category: 'forex',
          source: 'Bangladesh Bank Interbank',
          currentValue: 121.5,
          displayValue: '৳121.50',
          changeText: '+0.25%',
          isUp: true,
          trend: 'neutral',
          referencePeriod: 'Daily Interbank',
          note: 'Interbank rate',
        },
        {
          slug: 'forex-reserves-bpm6',
          name: 'BB Forex Reserves',
          nameBn: 'বাংলাদেশ ব্যাংক বৈদেশিক মুদ্রা রিজার্ভ',
          unit: 'USD Billion',
          category: 'banking',
          source: 'Bangladesh Bank (BPM6)',
          currentValue: 19.82,
          displayValue: '$19.82B',
          changeText: '+$210M MoM',
          isUp: true,
          trend: 'good',
          referencePeriod: 'Monthly BPM6',
          note: 'BPM6 standard',
        },
        {
          slug: 'cpi-inflation',
          name: 'CPI Inflation',
          nameBn: 'মুদ্রাস্ফীতি সূচক',
          unit: '%',
          category: 'inflation',
          source: 'Bangladesh Bureau of Statistics (BBS)',
          currentValue: 9.85,
          displayValue: '9.85%',
          changeText: '-0.15%',
          isUp: false,
          trend: 'good',
          referencePeriod: 'Latest Monthly BBS',
          note: 'Target: 7.5%',
        },
        {
          slug: 'monthly-remittance',
          name: 'Monthly Remittance',
          nameBn: 'মাসিক প্রবাসী আয়',
          unit: 'USD Billion',
          category: 'remittance',
          source: 'Bangladesh Bank',
          currentValue: 2.42,
          displayValue: '$2.42B',
          changeText: '+14.2% YoY',
          isUp: true,
          trend: 'good',
          referencePeriod: 'Banking Channel',
          note: 'Banking channel',
        },
        {
          slug: 'call-money-rate',
          name: 'Call Money Rate',
          nameBn: 'কল মানি রেট',
          unit: '%',
          category: 'banking',
          source: 'Dhaka Interbank Money Market',
          currentValue: 9.35,
          displayValue: '9.35%',
          changeText: '+0.10%',
          isUp: true,
          trend: 'warning',
          referencePeriod: 'Weighted Average',
          note: 'Liquidity tight',
        },
        {
          slug: 'lng-grid-supply',
          name: 'LNG / Grid Fuel',
          nameBn: 'এলএনজি ও গ্রিড গ্যাস সরবরাহ',
          unit: 'Status',
          category: 'energy',
          source: 'Petrobangla / RPGCL',
          currentValue: 1,
          displayValue: 'Stable',
          changeText: '2 FSRU active',
          isUp: true,
          trend: 'good',
          referencePeriod: 'Commercial Grid',
          note: 'Industrial grid',
        },
      ];
    }

    return indicators.map((ind) => {
      const latest = ind.observations[0];
      const prev = ind.observations[1];
      const val = latest?.value ?? 0;
      const prevVal = latest?.previousValue ?? prev?.value ?? val;
      const diff = val - prevVal;
      const pctChange = prevVal !== 0 ? ((diff / prevVal) * 100).toFixed(2) : '0.00';

      let displayValue = `${val}`;
      if (ind.unit === 'BDT') displayValue = `৳${val.toFixed(2)}`;
      else if (ind.unit === 'USD Billion') displayValue = `$${val.toFixed(2)}B`;
      else if (ind.unit === '%') displayValue = `${val.toFixed(2)}%`;
      else if (ind.unit === 'Status') displayValue = val >= 1 ? 'Stable' : 'Constrained';

      const isUp = diff >= 0;
      let trend: 'good' | 'warning' | 'neutral' = 'neutral';
      if (ind.category === 'inflation') {
        trend = isUp ? 'warning' : 'good'; // lower inflation is good
      } else if (ind.category === 'remittance' || ind.category === 'banking') {
        trend = isUp ? 'good' : 'warning';
      }

      const officialSourceUrls: Record<string, string> = {
        'usd-bdt': 'https://www.bb.org.bd/en/index.php/econdata/exchangerate',
        'forex-reserves-bpm6': 'https://www.bb.org.bd/en/index.php/econdata/intreserve',
        'cpi-inflation': 'http://www.bbs.gov.bd/',
        'monthly-remittance': 'https://www.bb.org.bd/en/index.php/econdata/wageremitance',
        'call-money-rate': 'https://www.bb.org.bd/en/index.php/econdata/callmoney',
        'lng-grid-supply': 'https://petrobangla.org.bd/',
      };

      return {
        slug: ind.slug,
        name: ind.name,
        nameBn: ind.nameBn,
        unit: ind.unit,
        category: ind.category,
        source: ind.source,
        sourceUrl: latest?.sourceUrl || officialSourceUrls[ind.slug] || 'https://www.bb.org.bd/',
        methodology: ind.methodology,
        currentValue: val,
        displayValue,
        previousValue: prevVal,
        changeText: `${isUp ? '+' : ''}${pctChange}%`,
        isUp,
        trend,
        referencePeriod: latest?.referencePeriod || 'Current',
        note: latest?.interpretation || ind.source,
      };
    });
  }
}
