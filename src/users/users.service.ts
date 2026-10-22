import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getPreferences(userId: string) {
    const prefs = await this.prisma.userPreference.findUnique({
      where: { userId },
    });
    if (!prefs) {
      throw new NotFoundException('Preferences not found');
    }
    return prefs;
  }

  async updatePreferences(userId: string, data: Partial<{
    preferredLanguage: 'ENGLISH' | 'BANGLA' | 'MIXED';
    analysisDepth: 'BRIEF' | 'STANDARD' | 'DEEP';
    notificationFrequency: string;
    geographicCoverage: string[];
    quietHoursStart: string;
    quietHoursEnd: string;
    darkMode: boolean;
  }>) {
    return this.prisma.userPreference.update({
      where: { userId },
      data,
    });
  }

  async getProfile(userId: string) {
    return this.prisma.userProfile.findUnique({
      where: { userId },
    });
  }

  async updateProfile(userId: string, data: Partial<{
    profession: string;
    industry: string;
    company: string;
    location: string;
    bio: string;
  }>) {
    return this.prisma.userProfile.update({
      where: { userId },
      data,
    });
  }
}
