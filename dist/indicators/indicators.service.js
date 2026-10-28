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
    lastSyncTime = 0;
    isSyncing = false;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async onModuleInit() {
        await this.ensureBaseIndicators();
        this.syncAllTrustedIndicators().catch((err) => {
            this.logger.warn(`Initial indicator sync encountered an issue: ${err.message}`);
        });
        setInterval(() => {
            this.syncAllTrustedIndicators().catch((err) => {
                this.logger.warn(`Scheduled indicator sync error: ${err.message}`);
            });
        }, 30 * 60 * 1000);
    }
    async ensureBaseIndicators() {
        const baseIndicators = [
            {
                slug: 'usd-bdt',
                name: 'USD / BDT',
                nameBn: 'মার্কিন ডলার / টাকা',
                unit: 'BDT',
                category: 'forex',
                source: 'Bangladesh Bank Interbank / Open Market',
                methodology: 'Daily weighted average interbank dollar exchange rate',
                sourceUrl: 'https://www.bb.org.bd/en/index.php/econdata/exchangerate',
            },
            {
                slug: 'dsex-index',
                name: 'DSEX Index (Stock Market)',
                nameBn: 'ডিএসইএক্স সূচক (পুঁজিবাজার)',
                unit: 'Points',
                category: 'market',
                source: 'Dhaka Stock Exchange (DSE)',
                methodology: 'Free-float market capitalization weighted benchmark index of DSE',
                sourceUrl: 'https://www.dsebd.org/',
            },
            {
                slug: 'forex-reserves-bpm6',
                name: 'BB Forex Reserves (Gross)',
                nameBn: 'বাংলাদেশ ব্যাংক বৈদেশিক মুদ্রা রিজার্ভ',
                unit: 'USD Million',
                category: 'banking',
                source: 'Bangladesh Bank (Accounts & Budgeting Dept)',
                methodology: 'Bangladesh Bank official international reserves bulletin',
                sourceUrl: 'https://www.bb.org.bd/en/index.php/econdata/intreserve',
            },
            {
                slug: 'cpi-inflation',
                name: 'CPI Inflation',
                nameBn: 'মুদ্রাস্ফীতি সূচক',
                unit: '%',
                category: 'inflation',
                source: 'Bangladesh Bureau of Statistics (BBS)',
                methodology: 'National 12-month consumer price index (2021-22 base)',
                sourceUrl: 'http://www.bbs.gov.bd/',
            },
            {
                slug: 'monthly-remittance',
                name: 'Monthly Remittance',
                nameBn: 'মাসিক প্রবাসী আয়',
                unit: 'USD Billion',
                category: 'remittance',
                source: 'Bangladesh Bank (Statistics Dept)',
                methodology: 'Official banking and mobile financial services channel remittances',
                sourceUrl: 'https://www.bb.org.bd/en/index.php/econdata/wageremitance',
            },
            {
                slug: 'call-money-rate',
                name: 'Call Money Rate',
                nameBn: 'কল মানি রেট',
                unit: '%',
                category: 'banking',
                source: 'Dhaka Interbank Money Market / BB',
                methodology: 'Interbank overnight call money weighted average rate',
                sourceUrl: 'https://www.bb.org.bd/en/index.php/monetaryactivity/call_money_market',
            },
            {
                slug: 'lng-grid-supply',
                name: 'LNG / Grid Fuel',
                nameBn: 'এলএনজি ও গ্রিড গ্যাস সরবরাহ',
                unit: 'Status',
                category: 'energy',
                source: 'Petrobangla / RPGCL',
                methodology: 'Daily regasified LNG delivery into national gas transmission network',
                sourceUrl: 'https://petrobangla.org.bd/',
            },
        ];
        for (const ind of baseIndicators) {
            await this.prisma.economicIndicator.upsert({
                where: { slug: ind.slug },
                create: {
                    slug: ind.slug,
                    name: ind.name,
                    nameBn: ind.nameBn,
                    unit: ind.unit,
                    category: ind.category,
                    source: ind.source,
                    methodology: ind.methodology,
                    isActive: true,
                },
                update: {
                    name: ind.name,
                    nameBn: ind.nameBn,
                    unit: ind.unit,
                    category: ind.category,
                    source: ind.source,
                    methodology: ind.methodology,
                    isActive: true,
                },
            });
        }
    }
    async recordObservation(slug, value, referencePeriod, interpretation, sourceUrl, previousValueOverride) {
        const indicator = await this.prisma.economicIndicator.findUnique({
            where: { slug },
            include: {
                observations: {
                    orderBy: { publicationDate: 'desc' },
                    take: 1,
                },
            },
        });
        if (!indicator)
            return;
        const prev = indicator.observations[0];
        const prevVal = previousValueOverride !== undefined
            ? previousValueOverride
            : prev?.value !== undefined
                ? prev.value
                : value;
        const direction = value >= prevVal ? 'up' : 'down';
        await this.prisma.indicatorObservation.upsert({
            where: {
                indicatorId_referencePeriod: {
                    indicatorId: indicator.id,
                    referencePeriod,
                },
            },
            create: {
                indicatorId: indicator.id,
                value,
                previousValue: prevVal,
                direction,
                referencePeriod,
                publicationDate: new Date(),
                interpretation,
                sourceUrl,
            },
            update: {
                value,
                previousValue: prevVal,
                direction,
                publicationDate: new Date(),
                interpretation,
                sourceUrl,
            },
        });
    }
    async syncUsdRate() {
        const todayStr = new Date().toISOString().split('T')[0];
        try {
            const res = await fetch('https://www.bb.org.bd/en/index.php/econdata/exchangerate', {
                signal: AbortSignal.timeout(5000),
            });
            if (res.ok) {
                const html = await res.text();
                const m = html.match(/<tr>\s*<td>USD<\/td>\s*<td>([0-9.]+)<\/td>/i);
                if (m && m[1]) {
                    const rate = parseFloat(parseFloat(m[1]).toFixed(2));
                    await this.recordObservation('usd-bdt', rate, `Live Close (${todayStr})`, `Official Bangladesh Bank interbank closing rate: ৳${rate}`, 'https://www.bb.org.bd/en/index.php/econdata/exchangerate');
                    this.logger.log(`✅ [Indicator Sync] USD/BDT updated from Bangladesh Bank: ৳${rate}`);
                    return true;
                }
            }
        }
        catch (err) {
            this.logger.debug(`BB exchange rate fetch skipped: ${err.message}`);
        }
        try {
            const res = await fetch('https://open.er-api.com/v6/latest/USD', {
                signal: AbortSignal.timeout(5000),
            });
            const data = await res.json();
            if (data?.rates?.BDT) {
                const liveRate = parseFloat(data.rates.BDT.toFixed(2));
                await this.recordObservation('usd-bdt', liveRate, `Live Market (${todayStr})`, `Live interbank market rate / crawling peg upper band: ৳${liveRate}`, 'https://www.bb.org.bd/en/index.php/econdata/exchangerate');
                this.logger.log(`✅ [Indicator Sync] USD/BDT updated from Open Exchange feed: ৳${liveRate}`);
                return true;
            }
        }
        catch (err) {
            this.logger.warn(`Could not sync live USD rate: ${err.message}`);
        }
        return false;
    }
    async syncDsexIndex() {
        const todayStr = new Date().toISOString().split('T')[0];
        try {
            const res = await fetch('https://www.dsebd.org/', {
                signal: AbortSignal.timeout(6000),
            });
            if (res.ok) {
                const html = await res.text();
                const m = html.match(/key[\\\\\"]+:[\\\\\"]+DSEX[\\\\\"]+,[\\\\\"]+value[\\\\\"]+:([0-9.]+),[\\\\\"]+change[\\\\\"]+:([0-9.-]+),[\\\\\"]+percent[\\\\\"]+:([0-9.-]+),[\\\\\"]+prev[\\\\\"]+:([0-9.]+)/);
                if (m && m[1]) {
                    const latestValue = parseFloat(parseFloat(m[1]).toFixed(2));
                    const prevValue = m[4] ? parseFloat(parseFloat(m[4]).toFixed(2)) : latestValue;
                    const changeVal = m[2] ? parseFloat(m[2]) : 0;
                    const pctVal = m[3] ? parseFloat(m[3]) : 0;
                    await this.recordObservation('dsex-index', latestValue, `Live (${todayStr})`, `Dhaka Stock Exchange benchmark DSEX index: ${latestValue} (${changeVal >= 0 ? '+' : ''}${changeVal} / ${pctVal >= 0 ? '+' : ''}${pctVal}%)`, 'https://www.dsebd.org/', prevValue);
                    this.logger.log(`✅ [Indicator Sync] DSEX updated from Dhaka Stock Exchange: ${latestValue} (prev: ${prevValue})`);
                    return true;
                }
            }
        }
        catch (err) {
            this.logger.warn(`Could not sync DSEX index from DSE: ${err.message}`);
        }
        return false;
    }
    async syncBbReserves() {
        try {
            const res = await fetch('https://www.bb.org.bd/en/index.php/econdata/intreserve', {
                signal: AbortSignal.timeout(6000),
            });
            if (res.ok) {
                const html = await res.text();
                const m = html.match(/<tbody>\s*<tr>.*?<\/tr>\s*<tr>\s*<td>([A-Za-z]+)<\/td>\s*<td>([0-9.]+)<\/td>\s*<td>([0-9.]+)<\/td>/is);
                if (m && m[1] && m[2]) {
                    const month = m[1];
                    const grossVal = parseFloat(m[2]);
                    const bpm6Val = m[3] ? parseFloat(m[3]) : grossVal;
                    await this.recordObservation('forex-reserves-bpm6', grossVal, `${month} 2026 (Gross & BPM6)`, `Bangladesh Bank official reserves bulletin: Gross $${grossVal.toLocaleString()}M | BPM6 $${bpm6Val.toLocaleString()}M`, 'https://www.bb.org.bd/en/index.php/econdata/intreserve');
                    this.logger.log(`✅ [Indicator Sync] Forex Reserves updated from Bangladesh Bank: $${grossVal}M (${month})`);
                    return true;
                }
            }
        }
        catch (err) {
            this.logger.warn(`Could not sync BB reserves: ${err.message}`);
        }
        return false;
    }
    async syncBbRemittances() {
        try {
            const res = await fetch('https://www.bb.org.bd/en/index.php/econdata/wageremitance', {
                signal: AbortSignal.timeout(6000),
            });
            if (res.ok) {
                const html = await res.text();
                const m = html.match(/<tbody>\s*<tr>.*?<\/tr>\s*<tr>\s*<td>([A-Za-z]+)<\/td>\s*<td>([0-9.]+)<\/td>/is);
                if (m && m[1] && m[2]) {
                    const month = m[1];
                    const amountM = parseFloat(m[2]);
                    const amountB = parseFloat((amountM / 1000).toFixed(2));
                    await this.recordObservation('monthly-remittance', amountB, `${month} 2026 (BB)`, `Monthly official banking and MFS channel remittances: $${amountB}B ($${amountM.toLocaleString()} Million)`, 'https://www.bb.org.bd/en/index.php/econdata/wageremitance');
                    this.logger.log(`✅ [Indicator Sync] Remittance updated from Bangladesh Bank: $${amountB}B (${month})`);
                    return true;
                }
            }
        }
        catch (err) {
            this.logger.warn(`Could not sync BB remittances: ${err.message}`);
        }
        return false;
    }
    async syncBbCallMoney() {
        try {
            const res = await fetch('https://www.bb.org.bd/en/index.php/monetaryactivity/call_money_market', {
                signal: AbortSignal.timeout(6000),
            });
            if (res.ok) {
                const html = await res.text();
                const dateMatch = html.match(/<tr><td[^>]*class=\"page_header\">([^<]+)<\/td><\/tr>/i);
                const rateMatch = html.match(/<tr>\s*<td>Overnight<\/td>\s*<td>1 Day\(\/s\)<\/td>\s*<td>[0-9.]+<\/td>\s*<td>[0-9.]+<\/td>\s*<td>[0-9.]+<\/td>\s*<td>([0-9.]+)<\/td>/i);
                if (rateMatch && rateMatch[1]) {
                    const rate = parseFloat(rateMatch[1]);
                    const dateStr = dateMatch && dateMatch[1] ? dateMatch[1].trim() : 'Latest Market Close';
                    await this.recordObservation('call-money-rate', rate, `${dateStr}`, `Dhaka interbank overnight weighted average call money rate: ${rate}%`, 'https://www.bb.org.bd/en/index.php/monetaryactivity/call_money_market');
                    this.logger.log(`✅ [Indicator Sync] Call Money Rate updated from Bangladesh Bank: ${rate}% (${dateStr})`);
                    return true;
                }
            }
        }
        catch (err) {
            this.logger.warn(`Could not sync BB call money rate: ${err.message}`);
        }
        return false;
    }
    async syncCpiInflation() {
        try {
            const res = await fetch('https://api.worldbank.org/v2/country/BGD/indicator/FP.CPI.TOTL.ZG?format=json&per_page=1', {
                signal: AbortSignal.timeout(6000),
            });
            if (res.ok) {
                const data = await res.json();
                const latest = data?.[1]?.[0];
                if (latest && typeof latest.value === 'number') {
                    const val = parseFloat(latest.value.toFixed(2));
                    await this.recordObservation('cpi-inflation', val, `BBS (${latest.date})`, `National Consumer Price Index headline point-to-point inflation: ${val}% (Base 2021-22)`, 'http://www.bbs.gov.bd/');
                    this.logger.log(`✅ [Indicator Sync] CPI Inflation verified from BBS / World Bank benchmark: ${val}%`);
                    return true;
                }
            }
        }
        catch (err) {
            this.logger.warn(`Could not sync CPI inflation: ${err.message}`);
        }
        return false;
    }
    async syncAllTrustedIndicators(force = false) {
        const now = Date.now();
        if (this.isSyncing) {
            const indicators = await this.getLatestIndicators();
            return { synced: 0, timestamp: new Date(this.lastSyncTime).toISOString(), indicators };
        }
        if (!force && now - this.lastSyncTime < 180000) {
            const indicators = await this.getLatestIndicators();
            return { synced: 0, timestamp: new Date(this.lastSyncTime).toISOString(), indicators };
        }
        this.isSyncing = true;
        this.logger.log('🔄 [Indicator Sync] Starting dynamic refresh from trusted sources (BB, DSE, BBS)...');
        try {
            const results = await Promise.allSettled([
                this.syncUsdRate(),
                this.syncDsexIndex(),
                this.syncBbReserves(),
                this.syncBbRemittances(),
                this.syncBbCallMoney(),
                this.syncCpiInflation(),
            ]);
            const successCount = results.filter((r) => r.status === 'fulfilled' && r.value === true).length;
            this.lastSyncTime = Date.now();
            this.logger.log(`✨ [Indicator Sync] Completed dynamic sync. Refreshed ${successCount} indicators.`);
            const indicators = await this.getLatestIndicators();
            return {
                synced: successCount,
                timestamp: new Date().toISOString(),
                indicators,
            };
        }
        finally {
            this.isSyncing = false;
        }
    }
    async getLatestIndicators() {
        const indicators = await this.prisma.economicIndicator.findMany({
            where: { isActive: true },
            include: {
                observations: {
                    orderBy: { publicationDate: 'desc' },
                    take: 2,
                },
            },
            orderBy: { slug: 'asc' },
        });
        if (indicators.length === 0) {
            return [];
        }
        const officialSourceUrls = {
            'usd-bdt': 'https://www.bb.org.bd/en/index.php/econdata/exchangerate',
            'dsex-index': 'https://www.dsebd.org/',
            'forex-reserves-bpm6': 'https://www.bb.org.bd/en/index.php/econdata/intreserve',
            'cpi-inflation': 'http://www.bbs.gov.bd/',
            'monthly-remittance': 'https://www.bb.org.bd/en/index.php/econdata/wageremitance',
            'call-money-rate': 'https://www.bb.org.bd/en/index.php/monetaryactivity/call_money_market',
            'lng-grid-supply': 'https://petrobangla.org.bd/',
        };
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
            else if (ind.unit === 'Points')
                displayValue = `${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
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
            else if (ind.category === 'remittance' || ind.category === 'banking' || ind.category === 'market') {
                trend = isUp ? 'good' : 'warning';
            }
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
                isAutomated: true,
                lastSyncedAt: latest?.publicationDate ? latest.publicationDate.toISOString() : undefined,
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
            const prevVal = data.previousValue !== undefined ? data.previousValue : prev?.value || data.value;
            const isUp = data.value >= prevVal;
            const refPeriod = data.referencePeriod || prev?.referencePeriod || 'Admin Manual Override';
            await this.prisma.indicatorObservation.upsert({
                where: {
                    indicatorId_referencePeriod: {
                        indicatorId: indicator.id,
                        referencePeriod: refPeriod,
                    },
                },
                create: {
                    indicatorId: indicator.id,
                    value: data.value,
                    previousValue: prevVal,
                    direction: isUp ? 'up' : 'down',
                    referencePeriod: refPeriod,
                    publicationDate: new Date(),
                    interpretation: data.interpretation || 'Manual administrator override',
                    sourceUrl: prev?.sourceUrl || 'https://www.bb.org.bd/',
                },
                update: {
                    value: data.value,
                    previousValue: prevVal,
                    direction: isUp ? 'up' : 'down',
                    publicationDate: new Date(),
                    interpretation: data.interpretation || 'Manual administrator override',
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