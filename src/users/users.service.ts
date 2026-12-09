import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { promises as fs } from 'fs';
import { join } from 'path';
import { JwtService } from '@nestjs/jwt';
import { signUserToken } from '../auth/jwt-config.js';

const ALLOWED_IMAGE_EXTENSIONS = new Set(['jpg', 'png', 'webp', 'gif']);

/** Returns a new object holding only the listed keys whose values are not undefined. */
function pickDefined<T extends object, K extends keyof T>(source: T, keys: K[]): Pick<T, K> {
  const out = {} as Pick<T, K>;
  for (const key of keys) {
    if (source[key] !== undefined) out[key] = source[key];
  }
  return out;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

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
    // Bumping tokenVersion signs out every other session; this one gets a fresh token.
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash, tokenVersion: { increment: 1 } },
      select: { id: true, email: true, role: true, tokenVersion: true },
    });

    const token = await signUserToken(this.jwtService, updated);
    return { message: 'Password changed successfully', token };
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
    // Copy only known scalar fields so a request body can never smuggle in
    // Prisma relation writes (e.g. `user: { update: { role: ... } }`).
    const prefs = pickDefined(data, [
      'preferredLanguage',
      'analysisDepth',
      'notificationFrequency',
      'geographicCoverage',
      'quietHoursStart',
      'quietHoursEnd',
      'darkMode',
    ]);
    return this.prisma.userPreference.upsert({
      where: { userId },
      create: { userId, ...prefs },
      update: prefs,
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
    const { name } = data;
    // Copy only known scalar fields so a request body can never smuggle in
    // Prisma relation writes (e.g. `user: { update: { role: ... } }`).
    const profileData = pickDefined(data, [
      'profession',
      'industry',
      'company',
      'location',
      'bio',
      'avatarUrl',
      'coverUrl',
    ]);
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
    // SVG is rejected: it can carry script and is served from our own origin.
    if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
      throw new BadRequestException('Only JPEG, PNG, WebP or GIF images are allowed');
    }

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
   * Public view of a member: display name, professional profile and interests only.
   * Email, role, account status and preferences are left out on purpose.
   */
  async getPublicProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        isActive: true,
        createdAt: true,
        profile: {
          select: {
            profession: true,
            industry: true,
            company: true,
            location: true,
            bio: true,
            avatarUrl: true,
            coverUrl: true,
          },
        },
        interests: {
          select: {
            category: {
              select: { id: true, slug: true, nameEn: true, nameBn: true, icon: true },
            },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new NotFoundException('User not found');
    }

    return {
      id: user.id,
      name: user.name,
      createdAt: user.createdAt,
      profile: user.profile,
      interestCategories: user.interests.map((ui) => ui.category),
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
    const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
    const offset = Math.max(Number(query.offset) || 0, 0);

    // Role filter and search are combined with AND, so searching keeps the role filter.
    const conditions: any[] = [];

    if (query.role && query.role !== 'ALL') {
      if (query.role === 'SUPER_ADMIN') {
        conditions.push({ role: 'SUPER_ADMIN' });
      } else if (query.role === 'ADMIN') {
        conditions.push({ OR: [{ role: 'ADMIN' }, { customRoleId: { not: null } }] });
      } else if (query.role === 'USER') {
        conditions.push({ role: 'USER', customRoleId: null });
      } else if (query.role === 'EDITOR') {
        conditions.push({ role: 'EDITOR' });
      }
    }

    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      conditions.push({ OR: [
        { name: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { profile: { profession: { contains: term, mode: 'insensitive' } } },
        { profile: { company: { contains: term, mode: 'insensitive' } } },
      ] });
    }

    const where = conditions.length > 0 ? { AND: conditions } : {};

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
