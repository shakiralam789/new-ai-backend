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
  private lastForexSync = 0;

  constructor(private readonly prisma: PrismaService) {}

  private async syncLiveForex() {
    const now = Date.now();
    // Throttle to sync at most once every 30 minutes
    if (now - this.lastForexSync < 1800000) return;
    this.lastForexSync = now;

    try {
      const res = await fetch('https://open.er-api.com/v6/latest/USD', {
        signal: AbortSignal.timeout(4000),
      });
      const data = await res.json();
      if (data?.rates?.BDT) {
        const liveRate = parseFloat(data.rates.BDT.toFixed(2));
        const ind = await this.prisma.economicIndicator.findUnique({
          where: { slug: 'usd-bdt' },
          include: { observations: { orderBy: { publicationDate: 'desc' }, take: 1 } },
        });
        if (ind) {
          const prev = ind.observations[0];
          const todayStr = new Date().toISOString().split('T')[0];
          const hasTodayObs = prev && (prev.referencePeriod.includes(todayStr) || prev.publicationDate.toISOString().startsWith(todayStr));
          if (!hasTodayObs) {
            await this.prisma.indicatorObservation.create({
              data: {
                indicatorId: ind.id,
                value: liveRate,
                previousValue: prev?.value || liveRate,
                direction: liveRate >= (prev?.value || liveRate) ? 'up' : 'down',
                referencePeriod: `Live (${todayStr})`,
                publicationDate: new Date(),
                interpretation: 'Live interbank market rate / crawling peg upper band',
                sourceUrl: 'https://www.bb.org.bd/en/index.php/econdata/exchangerate',
              },
            });
            this.logger.log(`Updated live USD/BDT market rate: ৳${liveRate}`);
          }
        }
      }
    } catch (err: any) {
      this.logger.warn(`Could not sync live forex: ${err.message}`);
    }
  }

  async getLatestIndicators(): Promise<IndicatorDto[]> {
    await this.syncLiveForex().catch(() => {});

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
      this.logger.warn('No active indicators found in database. Please seed or insert indicator observations.');
      return [];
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
      else if (ind.unit === 'USD Million') displayValue = `$${val.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}M`;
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

  async updateIndicator(
    slug: string,
    data: {
      value?: number;
      previousValue?: number;
      referencePeriod?: string;
      interpretation?: string;
      unit?: string;
      name?: string;
    },
  ) {
    const indicator = await this.prisma.economicIndicator.findUnique({
      where: { slug },
      include: {
        observations: {
          orderBy: { publicationDate: 'desc' },
          take: 1,
        },
      },
    });

    if (!indicator) {
      throw new Error(`Indicator with slug "${slug}" not found`);
    }

    if (data.name || data.unit) {
      await this.prisma.economicIndicator.update({
        where: { slug },
        data: {
          name: data.name || indicator.name,
          unit: data.unit || indicator.unit,
        },
      });
    }

    if (data.value !== undefined) {
      const prev = indicator.observations[0];
      const prevVal = data.previousValue !== undefined ? data.previousValue : (prev?.value || data.value);
      const isUp = data.value >= prevVal;
      const refPeriod = data.referencePeriod || prev?.referencePeriod || 'Latest Official Bulletin';

      await this.prisma.indicatorObservation.create({
        data: {
          indicatorId: indicator.id,
          value: data.value,
          previousValue: prevVal,
          direction: isUp ? 'up' : 'down',
          referencePeriod: refPeriod,
          publicationDate: new Date(),
          interpretation: data.interpretation || prev?.interpretation || 'Updated official bulletin',
        },
      });
    }

    return this.getLatestIndicators();
  }
}
