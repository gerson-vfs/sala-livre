import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ApiException } from '../common/api-exception';
import { UserRole } from '../users/user.entity';
import { AuthenticatedRequest, PUBLIC_ROUTE, ROUTE_ROLES } from './access';

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, targets)) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const match = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '');
    if (!match) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, 'TOKEN_REQUIRED', 'A bearer token is required.');
    }

    const claims = await this.verify(match[1]);
    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROUTE_ROLES, targets);
    if (roles && !roles.includes(claims.role)) {
      throw new ApiException(HttpStatus.FORBIDDEN, 'FORBIDDEN', 'Your role cannot perform this action.');
    }

    request.user = { id: claims.sub, role: claims.role };
    return true;
  }

  private async verify(token: string): Promise<{ sub: number; role: UserRole }> {
    try {
      const claims = await this.jwt.verifyAsync<{ sub: number; role: UserRole }>(token);
      if (Number.isSafeInteger(claims.sub) && claims.sub > 0 && Object.values(UserRole).includes(claims.role)) {
        return claims;
      }
    } catch {
      // Invalid signatures and expired tokens share the same response.
    }
    throw new ApiException(HttpStatus.UNAUTHORIZED, 'INVALID_TOKEN', 'The bearer token is invalid or expired.');
  }
}
