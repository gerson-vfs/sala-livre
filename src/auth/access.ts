import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { UserRole } from '../users/user.entity';

export interface AuthenticatedUser {
  id: number;
  role: UserRole;
}

export interface AuthenticatedRequest {
  headers: { authorization?: string };
  user: AuthenticatedUser;
}

export const PUBLIC_ROUTE = Symbol('publicRoute');
export const ROUTE_ROLES = Symbol('routeRoles');

export const Public = () => SetMetadata(PUBLIC_ROUTE, true);
export const Roles = (...roles: UserRole[]) => SetMetadata(ROUTE_ROLES, roles);
export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthenticatedUser =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
