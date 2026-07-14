import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseAdminService } from '../common/supabase-admin.service';
import { CreateUserDto, UpdateUserDetailsDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly supabaseAdmin: SupabaseAdminService,
  ) {}

  findAll(): Promise<User[]> {
    return this.prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
  }

  async findOne(id: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  /**
   * ADMIN provisions a team member by email. Without a password they log in via
   * Supabase and get JIT-linked on first login; with a password we create the
   * Supabase Auth login up front and store the resulting authId immediately.
   */
  async create(dto: CreateUserDto): Promise<User> {
    const email = dto.email.toLowerCase();
    const authId = dto.password
      ? await this.supabaseAdmin.ensureUserWithPassword(email, dto.password)
      : undefined;
    try {
      return await this.prisma.user.create({
        data: {
          fullName: dto.fullName,
          email,
          role: dto.role,
          ...(authId ? { authId } : {}),
        },
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new BadRequestException('A user with this email already exists');
      }
      throw err;
    }
  }

  /**
   * ADMIN sets/resets a member's login password. Provisions the Supabase Auth
   * login on the fly if the member hasn't logged in yet, stamping the authId.
   */
  async setPassword(id: string, password: string): Promise<User> {
    const user = await this.findOne(id);
    const authId = await this.supabaseAdmin.ensureUserWithPassword(
      user.email,
      password,
    );
    if (user.authId === authId) return user;
    return this.prisma.user.update({ where: { id }, data: { authId } });
  }

  /** ADMIN edits a team member's name/email (e.g. swapping in a real address for a placeholder). */
  async updateDetails(id: string, dto: UpdateUserDetailsDto): Promise<User> {
    await this.findOne(id);
    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
          ...(dto.email !== undefined ? { email: dto.email.toLowerCase() } : {}),
        },
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new BadRequestException('A user with this email already exists');
      }
      throw err;
    }
  }

  async updateRole(id: string, role: User['role']): Promise<User> {
    await this.findOne(id);
    return this.prisma.user.update({ where: { id }, data: { role } });
  }

  async setActive(id: string, active: boolean): Promise<User> {
    await this.findOne(id);
    return this.prisma.user.update({ where: { id }, data: { active } });
  }

  updateProfile(id: string, fullName?: string): Promise<User> {
    return this.prisma.user.update({
      where: { id },
      data: { ...(fullName !== undefined ? { fullName } : {}) },
    });
  }

  /** Link (or unlink) a CLIENT-role user to a Client for portal access. */
  async setClient(id: string, clientId?: string): Promise<User> {
    await this.findOne(id);
    if (clientId) {
      const client = await this.prisma.client.findUnique({ where: { id: clientId } });
      if (!client) throw new NotFoundException('Client not found');
    }
    return this.prisma.user.update({
      where: { id },
      data: { clientId: clientId ?? null },
    });
  }
}
