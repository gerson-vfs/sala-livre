import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Public } from './access';
import { AuthService } from './auth.service';
import { CredentialsDto } from './credentials.dto';

@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body() credentials: CredentialsDto) {
    return this.auth.register(credentials);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() credentials: CredentialsDto) {
    return this.auth.login(credentials);
  }
}
