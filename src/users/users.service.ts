import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserRole } from '@prisma/client';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getPreferences(userId: string) {
    let prefs = await this.prisma.userPreference.findUnique({
      where: { userId },
    });
    if (!prefs) {
      prefs = await this.prisma.userPreference.create({
        data: { userId },
      });
    }
    return prefs;
  }

  async updatePreferences(
    userId: string,
    data: Partial<{
      preferredLanguage: 'ENGLISH' | 'BANGLA' | 'MIXED';
      analysisDepth: 'BRIEF' | 'STANDARD' | 'DEEP';
      notificationFrequency: string;
      geographicCoverage: string[];
      quietHoursStart: string;
      quietHoursEnd: string;
      darkMode: boolean;
    }>,
  ) {
    return this.prisma.userPreference.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
  }

  async getProfile(userId: string) {
    return this.prisma.userProfile.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
  }

  async updateProfile(
    userId: string,
    data: Partial<{
      name?: string;
      profession?: string;
      industry?: string;
      company?: string;
      location?: string;
      bio?: string;
    }>,
  ) {
    const { name, ...profileData } = data;
    if (name !== undefined) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { name },
      });
    }
    return this.prisma.userProfile.upsert({
      where: { userId },
      create: { userId, ...profileData },
      update: profileData,
    });
  }

  /**
   * Get full user profile with dossier, interests, and activity stats
   */
  async getUserProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        onboardingDone: true,
        createdAt: true,
        profile: true,
        preferences: true,
        interests: {
          include: {
            category: {
              select: {
                id: true,
                slug: true,
                nameEn: true,
                nameBn: true,
                icon: true,
              },
            },
          },
        },
        _count: {
          select: {
            interests: true,
            savedArticles: true,
            readingEvents: true,
            feedback: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Auto-create profile if missing
    if (!user.profile) {
      const profile = await this.prisma.userProfile.create({
        data: { userId },
      });
      user.profile = profile;
    }

    return {
      ...user,
      interestCategories: user.interests.map((ui) => ui.category),
    };
  }

  /**
   * Superadmin: List users with pagination and search
   */
  async findAllUsers(query: {
    search?: string;
    role?: string;
    limit?: number;
    offset?: number;
  }) {
    const limit = Number(query.limit) || 20;
    const offset = Number(query.offset) || 0;

    const where: any = {};

    if (query.role && query.role !== 'ALL') {
      where.role = query.role as UserRole;
    }

    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { profile: { profession: { contains: term, mode: 'insensitive' } } },
        { profile: { company: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          onboardingDone: true,
          createdAt: true,
          updatedAt: true,
          profile: true,
          interests: {
            take: 5,
            include: {
              category: {
                select: {
                  id: true,
                  slug: true,
                  nameEn: true,
                  nameBn: true,
                  icon: true,
                },
              },
            },
          },
          _count: {
            select: {
              interests: true,
              savedArticles: true,
              readingEvents: true,
            },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      users: users.map((u) => ({
        ...u,
        interestCategories: u.interests.map((ui) => ui.category),
      })),
      total,
      limit,
      offset,
    };
  }

  /**
   * Superadmin: Update role (USER, EDITOR, ADMIN)
   */
  async updateUserRole(userId: string, role: UserRole) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.prisma.user.update({
      where: { id: userId },
      data: { role },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
      },
    });
  }

  /**
   * Superadmin: Toggle active/suspended status
   */
  async updateUserStatus(userId: string, isActive: boolean) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.prisma.user.update({
      where: { id: userId },
      data: { isActive },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
      },
    });
  }
}
