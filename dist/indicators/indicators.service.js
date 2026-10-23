var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var IndicatorsService_1;
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
let IndicatorsService = IndicatorsService_1 = class IndicatorsService {
    prisma;
    logger = new Logger(IndicatorsService_1.name);
    lastForexSync = 0;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async syncLiveForex() {
        const now = Date.now();
        if (now - this.lastForexSync < 1800000)
            return;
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
        }
        catch (err) {
            this.logger.warn(`Could not sync live forex: ${err.message}`);
        }
    }
    async getLatestIndicators() {
        await this.syncLiveForex().catch(() => { });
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
            if (ind.unit === 'BDT')
                displayValue = `৳${val.toFixed(2)}`;
            else if (ind.unit === 'USD Billion')
                displayValue = `$${val.toFixed(2)}B`;
            else if (ind.unit === 'USD Million')
                displayValue = `$${val.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}M`;
            else if (ind.unit === '%')
                displayValue = `${val.toFixed(2)}%`;
            else if (ind.unit === 'Status')
                displayValue = val >= 1 ? 'Stable' : 'Constrained';
            const isUp = diff >= 0;
            let trend = 'neutral';
            if (ind.category === 'inflation') {
                trend = isUp ? 'warning' : 'good';
            }
            else if (ind.category === 'remittance' || ind.category === 'banking') {
                trend = isUp ? 'good' : 'warning';
            }
            const officialSourceUrls = {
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
    async updateIndicator(slug, data) {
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
};
IndicatorsService = IndicatorsService_1 = __decorate([
    Injectable(),
    __metadata("design:paramtypes", [PrismaService])
], IndicatorsService);
export { IndicatorsService };
//# sourceMappingURL=indicators.service.js.map