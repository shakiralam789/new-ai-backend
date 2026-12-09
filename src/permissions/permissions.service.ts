import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { signUserToken } from '../auth/jwt-config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';

export interface SystemPermissionDef {
  key: string;
  label: string;
  category: string;
  description: string;
}

export const SYSTEM_PERMISSIONS: SystemPermissionDef[] = [
  {
    key: 'manage_team',
    label: 'Manage Team & Roles',
    category: 'Administration',
    description: 'Create custom roles, invite team members, assign roles, and grant permissions.',
  },
  {
    key: 'manage_professions',
    label: 'Approve & Manage Professions',
    category: 'Taxonomy',
    description: 'Review custom user professions, accept submissions into catalog, and create new roles.',
  },
  {
    key: 'manage_sources',
    label: 'Manage News Sources',
    category: 'Content',
    description: 'Add, modify, and monitor RSS publishers and news scrapers.',
  },
  {
    key: 'trigger_crawl',
    label: 'Trigger Content Ingestion',
    category: 'Content',
    description: 'Initiate manual ingestion, backfills, and source synchronization.',
  },
  {
    key: 'manage_indicators',
    label: 'Manage Economic Indicators',
    category: 'Intelligence',
    description: 'Update BDT rates, inflation, forex reserves, and market metrics.',
  },
  {
    key: 'manage_interests',
    label: 'Manage Interest Sectors',
    category: 'Taxonomy',
    description: 'Configure interest channels, keywords, and routing rules.',
  },
  {
    key: 'manage_ai',
    label: 'AI & Cost Analytics',
    category: 'AI Controls',
    description: 'Configure AI model pricing, spend alerts, cache tuning, and review token usage.',
  },
  {
    key: 'manage_users',
    label: 'Manage Public Members',
    category: 'Administration',
    description: 'View reader directories, suspend accounts, and view user metrics.',
  },
];

@Injectable()
export class PermissionsService {
  private readonly logger = new Logger(PermissionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Auto-seed default custom roles (Administrator, Content Editor, Analyst) if none exist
   */
  async seedInitialIfNeeded() {
    const count = await this.prisma.customRole.count();
    if (count > 0) return;

    this.logger.log('Seeding initial custom roles...');

    const defaults = [
      {
        name: 'Administrator',
        slug: 'administrator',
        description: 'Operational manager with access to all content, taxonomy, and analytics.',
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

    for (const def of defaults) {
      await this.prisma.customRole.upsert({
        where: { slug: def.slug },
        update: {},
        create: def,
      });
    }

    this.logger.log('Custom roles seeded successfully.');
  }

  // ─── CUSTOM ROLE CRUD ────────────────────────────────────────────────────────

  /**
   * Superadmin: List all custom roles with member counts and permissions
   */
  async getAllCustomRoles() {
    await this.seedInitialIfNeeded();
    return this.prisma.customRole.findMany({
      include: {
        _count: {
          select: { users: true },
        },
      },
      orderBy: [{ isSystem: 'desc' }, { createdAt: 'asc' }],
    });
  }

  /**
   * Superadmin: Get available permissions list
   */
  getAvailablePermissions() {
    return SYSTEM_PERMISSIONS;
  }

  /**
   * Superadmin: Create a new custom role with selected permissions
   */
  async createCustomRole(data: {
    name: string;
    description?: string;
    permissions: string[];
  }) {
    const cleanName = data.name.trim();
    if (!cleanName) throw new BadRequestException('Role name is required.');

    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');

    const existing = await this.prisma.customRole.findFirst({
      where: {
        OR: [
          { name: { equals: cleanName, mode: 'insensitive' } },
          { slug },
        ],
      },
    });

    if (existing) {
      throw new ConflictException(`Role with name "${cleanName}" already exists.`);
    }

    return this.prisma.customRole.create({
      data: {
        name: cleanName,
        slug,
        description: data.description?.trim() || null,
        permissions: data.permissions || [],
        isSystem: false,
      },
    });
  }

  /**
   * Superadmin: Update an existing custom role
   */
  async updateCustomRole(
    id: string,
    data: {
      name?: string;
      description?: string;
      permissions?: string[];
    },
  ) {
    const role = await this.prisma.customRole.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Role not found.');

    const updateData: any = {};
    if (data.name) {
      updateData.name = data.name.trim();
      updateData.slug = updateData.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
    }
    if (data.description !== undefined) {
      updateData.description = data.description.trim() || null;
    }
    if (data.permissions !== undefined) {
      updateData.permissions = data.permissions;
    }

    return this.prisma.customRole.update({
      where: { id },
      data: updateData,
    });
  }

  /**
   * Superadmin: Delete a custom role
   */
  async deleteCustomRole(id: string) {
    const role = await this.prisma.customRole.findUnique({
      where: { id },
      include: { _count: { select: { users: true } } },
    });
    if (!role) throw new NotFoundException('Role not found.');

    if (role.isSystem) {
      throw new BadRequestException('System default roles cannot be deleted.');
    }

    // Detach all users from this role first
    await this.prisma.user.updateMany({
      where: { customRoleId: id },
      data: { customRoleId: null, role: 'USER' },
    });

    return this.prisma.customRole.delete({ where: { id } });
  }

  // ─── TEAM MEMBER MANAGEMENT ──────────────────────────────────────────────────

  /**
   * Superadmin: Get all administrative team members with custom role attached
   */
  async getTeamMembers() {
    await this.seedInitialIfNeeded();
    const team = await this.prisma.user.findMany({
      where: {
        OR: [
          { role: { in: ['SUPER_ADMIN', 'ADMIN', 'EDITOR'] } },
          { customRoleId: { not: null } },
        ],
      },
      include: {
        profile: true,
        customRole: true,
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
    });

    return team.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      customRoleId: u.customRoleId,
      customRole: u.customRole,
      isActive: u.isActive,
      avatarUrl: u.profile?.avatarUrl,
      profession: u.profile?.profession,
      createdAt: u.createdAt,
    }));
  }

  /**
   * Superadmin: Add or invite team member and assign custom role
   */
  async addTeamMember(data: {
    name: string;
    email: string;
    password?: string;
    customRoleId?: string;
    isSuperAdmin?: boolean;
  }) {
    const email = data.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });

    const roleToAssign: UserRole = data.isSuperAdmin ? 'SUPER_ADMIN' : 'ADMIN';

    if (existing) {
      return this.prisma.user.update({
        where: { id: existing.id },
        data: {
          role: roleToAssign,
          customRoleId: data.isSuperAdmin ? null : data.customRoleId || null,
          name: data.name.trim() || existing.name,
        },
        include: { customRole: true },
      });
    }

    // New accounts need an explicit password; there is no shared default.
    // (The UI onboards new members through direct-create, where they set their own.)
    if (!data.password?.trim()) {
      throw new BadRequestException('A password of at least 8 characters is required to create a new team member.');
    }
    const passwordHash = await bcrypt.hash(data.password.trim(), 12);

    return this.prisma.user.create({
      data: {
        name: data.name.trim(),
        email,
        passwordHash,
        role: roleToAssign,
        customRoleId: data.isSuperAdmin ? null : data.customRoleId || null,
        isActive: true,
        onboardingDone: true,
      },
      include: { customRole: true },
    });
  }

  /**
   * Superadmin: Update a team member's role assignment or status
   */
  async updateTeamMember(
    id: string,
    data: {
      customRoleId?: string | null;
      isSuperAdmin?: boolean;
      isActive?: boolean;
      name?: string;
    },
  ) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('Team member not found');

    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name.trim();
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    if (data.isSuperAdmin !== undefined) {
      if (data.isSuperAdmin) {
        updateData.role = 'SUPER_ADMIN';
        updateData.customRoleId = null;
      } else {
        updateData.role = 'ADMIN';
        updateData.customRoleId = data.customRoleId || null;
      }
    } else if (data.customRoleId !== undefined) {
      updateData.customRoleId = data.customRoleId;
      updateData.role = 'ADMIN';
    }

    return this.prisma.user.update({
      where: { id },
      data: updateData,
      include: { customRole: true },
    });
  }

  /**
   * Superadmin: Demote / Remove a team member
   */
  async removeTeamMember(id: string) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) throw new NotFoundException('Team member not found');

    return this.prisma.user.update({
      where: { id },
      data: { role: 'USER', customRoleId: null },
    });
  }

  // ─── TEAM INVITATIONS (TWO-WAY ONBOARDING) ──────────────────────────────────

  /**
   * Superadmin: Invite an existing user to the Admin Team
   */
  async inviteExistingUser(
    inviterId: string,
    data: { email: string; customRoleId?: string },
  ) {
    const email = data.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user) {
      throw new NotFoundException(
        `No registered user found with email "${email}". To create a brand new account, use "Direct Create Team Member".`,
      );
    }

    if (user.role === 'SUPER_ADMIN') {
      throw new BadRequestException('This user is already a Superadmin.');
    }

    if (user.role === 'ADMIN' && user.customRoleId === data.customRoleId) {
      throw new BadRequestException('This user is already an Admin team member with this role.');
    }

    let customRole: any = null;
    if (data.customRoleId) {
      customRole = await this.prisma.customRole.findUnique({
        where: { id: data.customRoleId },
      });
      if (!customRole) throw new NotFoundException('Selected custom role not found.');
    }

    // Invalidate any existing PENDING invitation for this email
    await this.prisma.teamInvitation.updateMany({
      where: { email, status: 'PENDING' },
      data: { status: 'REVOKED' },
    });

    const token = randomUUID();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const invitation = await this.prisma.teamInvitation.create({
      data: {
        email,
        userId: user.id,
        customRoleId: data.customRoleId || null,
        invitedById: inviterId,
        token,
        status: 'PENDING',
        expiresAt,
      },
      include: {
        customRole: true,
        user: true,
      },
    });

    const inviter = await this.prisma.user.findUnique({ where: { id: inviterId } });
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';
    const inviteUrl = `${frontendUrl}/accept-invitation?token=${token}`;

    const roleName = customRole ? customRole.name : 'Administrator';
    const inviterName = inviter?.name || 'Superadmin';

    await this.mailService.sendTeamInvitationEmail(
      email,
      inviteUrl,
      roleName,
      inviterName,
    );

    return {
      invitation,
      message: `Team invitation dispatched successfully to ${email}.`,
    };
  }

  /**
   * Superadmin: Direct create new team member - dispatches invitation for member to set password and accept appointment
   */
  async directCreateTeamMember(
    inviterId: string,
    data: {
      name: string;
      email: string;
      customRoleId?: string;
    },
  ) {
    const email = data.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });

    if (existing) {
      throw new ConflictException(
        `An account with email "${email}" already exists. Please use "Invite Existing User" instead.`,
      );
    }

    let customRole: any = null;
    if (data.customRoleId) {
      customRole = await this.prisma.customRole.findUnique({
        where: { id: data.customRoleId },
      });
      if (!customRole) throw new NotFoundException('Selected custom role not found.');
    }

    // Invalidate any existing PENDING invitation for this email
    await this.prisma.teamInvitation.updateMany({
      where: { email, status: 'PENDING' },
      data: { status: 'REVOKED' },
    });

    // Create user with unguessable random password hash until they set their password
    const temporaryRandomHash = await bcrypt.hash(randomUUID(), 12);
    const user = await this.prisma.user.create({
      data: {
        name: data.name.trim(),
        email,
        passwordHash: temporaryRandomHash,
        role: 'USER', // Starts as reader, upgraded to ADMIN when they accept appointment
        customRoleId: null,
        isActive: true,
        onboardingDone: true,
        profile: { create: {} },
        preferences: { create: {} },
      },
    });

    const token = randomUUID();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const invitation = await this.prisma.teamInvitation.create({
      data: {
        email,
        userId: user.id,
        customRoleId: data.customRoleId || null,
        invitedById: inviterId,
        token,
        status: 'PENDING',
        needsPasswordSetup: true,
        expiresAt,
      },
      include: {
        customRole: true,
        user: true,
      },
    });

    const inviter = await this.prisma.user.findUnique({ where: { id: inviterId } });
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';
    const inviteUrl = `${frontendUrl}/accept-invitation?token=${token}`;

    const roleName = customRole ? customRole.name : 'Administrator';
    const inviterName = inviter?.name || 'Superadmin';

    await this.mailService.sendTeamInvitationEmail(
      email,
      inviteUrl,
      roleName,
      inviterName,
    );

    return {
      invitation,
      message: `Account created for ${user.name}. An onboarding invitation has been dispatched to ${email} to set their password.`,
    };
  }

  /**
   * Superadmin: List all team invitations
   */
  async getAllInvitations() {
    return this.prisma.teamInvitation.findMany({
      include: {
        customRole: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            profile: { select: { avatarUrl: true, profession: true } },
          },
        },
        invitedBy: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Superadmin: Revoke / Cancel an invitation
   */
  async revokeInvitation(id: string) {
    const inv = await this.prisma.teamInvitation.findUnique({ where: { id } });
    if (!inv) throw new NotFoundException('Invitation not found.');

    return this.prisma.teamInvitation.update({
      where: { id },
      data: { status: 'REVOKED' },
    });
  }

  /**
   * Superadmin: Resend an invitation email
   */
  async resendInvitation(id: string) {
    const inv = await this.prisma.teamInvitation.findUnique({
      where: { id },
      include: { customRole: true, invitedBy: true },
    });
    if (!inv) throw new NotFoundException('Invitation not found.');

    const token = randomUUID();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const updated = await this.prisma.teamInvitation.update({
      where: { id },
      data: { token, expiresAt, status: 'PENDING' },
    });

    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';
    const inviteUrl = `${frontendUrl}/accept-invitation?token=${token}`;
    const roleName = inv.customRole?.name || 'Administrator';
    const inviterName = inv.invitedBy?.name || 'Superadmin';

    await this.mailService.sendTeamInvitationEmail(
      inv.email,
      inviteUrl,
      roleName,
      inviterName,
    );

    return { message: `Invitation resent to ${inv.email}.` };
  }

  /**
   * User Profile: Get pending invitations for logged-in user
   */
  async getPendingInvitationsForUser(email: string, userId: string) {
    return this.prisma.teamInvitation.findMany({
      where: {
        status: 'PENDING',
        expiresAt: { gt: new Date() },
        OR: [{ email: email.toLowerCase() }, { userId }],
      },
      include: {
        customRole: true,
        invitedBy: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * User / Profile: Accept an invitation
   */
  async acceptInvitation(invitationId: string, userId: string) {
    const inv = await this.prisma.teamInvitation.findUnique({
      where: { id: invitationId },
      include: { customRole: true },
    });

    if (!inv || inv.status !== 'PENDING') {
      throw new BadRequestException('Invalid or expired invitation.');
    }

    if (new Date() > inv.expiresAt) {
      await this.prisma.teamInvitation.update({
        where: { id: invitationId },
        data: { status: 'EXPIRED' },
      });
      throw new BadRequestException('This invitation has expired.');
    }

    // Verify user matches the invited email
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.email.toLowerCase() !== inv.email.toLowerCase()) {
      throw new BadRequestException(
        `Wrong user. This invitation was sent to ${inv.email}. Please sign in with the correct account.`,
      );
    }

    // Upgrade user to ADMIN with custom role
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        role: 'ADMIN',
        customRoleId: inv.customRoleId,
      },
    });

    await this.prisma.teamInvitation.update({
      where: { id: invitationId },
      data: { status: 'ACCEPTED', userId },
    });

    return {
      message: `Congratulations! You have joined the Bangladesh Radar Admin Team as ${inv.customRole?.name || 'Administrator'}.`,
    };
  }

  /**
   * User / Profile: Decline an invitation
   */
  async declineInvitation(invitationId: string, userId: string) {
    const inv = await this.prisma.teamInvitation.findUnique({
      where: { id: invitationId },
    });

    if (!inv || inv.status !== 'PENDING') {
      throw new BadRequestException('Invalid invitation.');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.email.toLowerCase() !== inv.email.toLowerCase()) {
      throw new BadRequestException(
        `Wrong user. This invitation was sent to ${inv.email}.`,
      );
    }

    await this.prisma.teamInvitation.update({
      where: { id: invitationId },
      data: { status: 'DECLINED', userId },
    });

    return { message: 'Invitation declined.' };
  }

  /**
   * Public: Inspect invitation by token
   */
  async getInvitationByToken(token: string) {
    const inv = await this.prisma.teamInvitation.findUnique({
      where: { token },
      include: {
        customRole: true,
        invitedBy: { select: { name: true, email: true } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!inv) throw new NotFoundException('Invitation not found.');

    const isExpired = new Date() > inv.expiresAt || inv.status !== 'PENDING';

    return {
      id: inv.id,
      email: inv.email,
      name: inv.user?.name || null,
      roleName: inv.customRole?.name || 'Administrator',
      roleDescription: inv.customRole?.description,
      permissions: inv.customRole?.permissions || [],
      inviterName: inv.invitedBy?.name || 'Superadmin',
      status: inv.status,
      isExpired,
      expiresAt: inv.expiresAt,
      needsPasswordSetup: inv.needsPasswordSetup,
    };
  }

  /**
   * Public: Set initial password for direct team onboarding
   */
  async setPasswordForInvitation(token: string, password: string) {
    const inv = await this.prisma.teamInvitation.findUnique({
      where: { token },
      include: { user: true, customRole: true },
    });

    // Only direct-create invitations set a password, and only once. Without this check
    // the link could reset an existing user's password, and could be reused for 7 days.
    if (!inv || inv.status !== 'PENDING' || !inv.needsPasswordSetup) {
      throw new BadRequestException('Invalid or expired invitation.');
    }

    if (new Date() > inv.expiresAt) {
      throw new BadRequestException('This invitation has expired.');
    }

    if (!password || password.trim().length < 6) {
      throw new BadRequestException('Password must be at least 6 characters long.');
    }

    if (!inv.user) {
      throw new BadRequestException('Invited user account not found.');
    }

    // Claim the setup step atomically so two concurrent requests can't both set a password.
    const claimed = await this.prisma.teamInvitation.updateMany({
      where: { id: inv.id, needsPasswordSetup: true },
      data: { needsPasswordSetup: false },
    });
    if (claimed.count !== 1) {
      throw new BadRequestException('Invalid or expired invitation.');
    }

    const passwordHash = await bcrypt.hash(password.trim(), 12);

    const { tokenVersion, ...updatedUser } = await this.prisma.user.update({
      where: { id: inv.user.id },
      data: { passwordHash, tokenVersion: { increment: 1 } },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        customRoleId: true,
        onboardingDone: true,
        tokenVersion: true,
      },
    });

    const jwtToken = await signUserToken(this.jwtService, { ...updatedUser, tokenVersion });

    return {
      token: jwtToken,
      user: updatedUser,
      message: 'Password set successfully. You can now accept or decline your team appointment.',
    };
  }

  /**
   * Superadmin: Dedicated API search for registered users by email or name for team invitation
   */
  async searchUsersForInvite(search: string) {
    const term = (search || '').trim();
    if (!term) {
      return [];
    }

    const users = await this.prisma.user.findMany({
      where: {
        OR: [
          { email: { contains: term, mode: 'insensitive' } },
          { name: { contains: term, mode: 'insensitive' } },
        ],
      },
      take: 10,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        customRoleId: true,
        profile: {
          select: {
            avatarUrl: true,
          },
        },
        customRole: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (users.length === 0) {
      return [];
    }

    // Check pending invitations for these emails
    const emails = users.map((u) => u.email);
    const pendingInvs = await this.prisma.teamInvitation.findMany({
      where: {
        email: { in: emails },
        status: 'PENDING',
      },
      select: {
        email: true,
      },
    });
    const pendingEmails = new Set(pendingInvs.map((i) => i.email.toLowerCase()));

    return users.map((u) => {
      const isTeamMember =
        u.role === 'SUPER_ADMIN' ||
        u.role === 'ADMIN' ||
        Boolean(u.customRoleId);
      const hasPendingInvite = pendingEmails.has(u.email.toLowerCase());

      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        avatarUrl: u.profile?.avatarUrl || null,
        customRoleName: u.customRole?.name || null,
        isTeamMember,
        hasPendingInvite,
      };
    });
  }
}
