import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@prisma/client';

export const ROLES_KEY = 'roles';

/** Restrict a route to the given roles. RolesGuard enforces it. */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
