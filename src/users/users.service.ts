import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { promises as fs } from 'fs';
import { join } from 'path';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Change current user's password with old password verification
   */
  async changePassword(userId: string, currentPass: string, newPass: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const matches = await bcrypt.compare(currentPass, user.passwordHash);
    if (!matches) {
      throw new BadRequestException('Current password does not match');
    }

    if (!newPass || newPass.length < 6) {
      throw new BadRequestException('New password must be at least 6 characters long');
    }

    const passwordHash = await bcrypt.hash(newPass, 12);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return { message: 'Password changed successfully' };
  }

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
      avatarUrl?: string | null;
      coverUrl?: string | null;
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
   * Save uploaded base64 avatar or cover photo
   */
  async saveUserImage(
    userId: string,
    dataUrl: string,
    type: 'avatar' | 'cover',
  ) {
    if (!dataUrl || typeof dataUrl !== 'string') {
      throw new BadRequestException('Invalid image data provided');
    }

    // Match data:[<mediatype>];base64,<data>
    const matches = dataUrl.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
    if (!matches) {
      throw new BadRequestException('Image must be a valid base64 data URL (e.g. data:image/jpeg;base64,...)');
    }

    let ext = matches[1].toLowerCase();
    if (ext === 'jpeg') ext = 'jpg';
    if (ext === 'svg+xml') ext = 'svg';

    const base64Data = matches[2];
    const buffer = Buffer.from(base64Data, 'base64');

    if (buffer.length > 10 * 1024 * 1024) {
      throw new BadRequestException('Image file size exceeds 10MB limit');
    }

    const folder = type === 'avatar' ? 'avatars' : 'covers';
    const uploadDir = join(process.cwd(), 'uploads', folder);
    await fs.mkdir(uploadDir, { recursive: true });

    const filename = `${userId}-${Date.now()}.${ext}`;
    const filePath = join(uploadDir, filename);
    await fs.writeFile(filePath, buffer);

    const relativeUrl = `/uploads/${folder}/${filename}`;

    const updateData = type === 'avatar' ? { avatarUrl: relativeUrl } : { coverUrl: relativeUrl };
    await this.prisma.userProfile.upsert({
      where: { userId },
      create: { userId, ...updateData },
      update: updateData,
    });

    return {
      success: true,
      url: relativeUrl,
      type,
    };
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
      if (query.role === 'SUPER_ADMIN') {
        where.role = 'SUPER_ADMIN';
      } else if (query.role === 'ADMIN') {
        where.OR = [
          { role: 'ADMIN' },
          { customRoleId: { not: null } },
        ];
      } else if (query.role === 'USER') {
        where.role = 'USER';
        where.customRoleId = null;
      } else if (query.role === 'EDITOR') {
        where.role = 'EDITOR';
      }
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

    const [users, total, superAdminCount, adminTeamCount, readerCount, editorCount] = await Promise.all([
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
          customRoleId: true,
          customRole: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          teamInvitationsReceived: {
            where: { status: 'PENDING' },
            select: {
              id: true,
              customRole: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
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
      this.prisma.user.count({ where: { role: 'SUPER_ADMIN' } }),
      this.prisma.user.count({
        where: {
          OR: [
            { role: 'ADMIN' },
            { customRoleId: { not: null } },
          ],
        },
      }),
      this.prisma.user.count({
        where: {
          role: 'USER',
          customRoleId: null,
        },
      }),
      this.prisma.user.count({ where: { role: 'EDITOR' } }),
    ]);

    return {
      users: users.map((u) => ({
        ...u,
        avatarUrl: u.profile?.avatarUrl || null,
        pendingInvitation: u.teamInvitationsReceived?.[0] || null,
        interestCategories: u.interests.map((ui) => ui.category),
      })),
      stats: {
        total: await this.prisma.user.count(),
        superAdminCount,
        adminTeamCount,
        readerCount,
        editorCount,
      },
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
