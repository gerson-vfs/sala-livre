import { HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash } from 'bcryptjs';
import { Repository } from 'typeorm';
import { ApiException } from '../common/api-exception';
import { matchesPostgresError } from '../database/postgres-error';
import { User, UserRole } from '../users/user.entity';
import { CredentialsDto } from './credentials.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
  ) {}

  async register(
    credentials: CredentialsDto,
    role = UserRole.User,
  ): Promise<Pick<User, 'id' | 'email' | 'role'>> {
    try {
      const user = await this.users.save({
        email: credentials.email,
        passwordHash: await hash(credentials.password, 12),
        role,
      });
      return { id: user.id, email: user.email, role: user.role };
    } catch (error) {
      if (matchesPostgresError(error, '23505', 'users_email_key')) {
        throw new ApiException(HttpStatus.CONFLICT, 'EMAIL_ALREADY_REGISTERED', 'This email is already registered.');
      }
      throw error;
    }
  }

  async login(credentials: CredentialsDto): Promise<{ accessToken: string }> {
    const user = await this.users.findOne({
      where: { email: credentials.email },
      select: { id: true, role: true, passwordHash: true },
    });

    if (!user || !(await compare(credentials.password, user.passwordHash))) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }

    return { accessToken: await this.jwt.signAsync({ sub: user.id, role: user.role }) };
  }
}
