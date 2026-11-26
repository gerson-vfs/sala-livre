import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { ApiException } from './api-exception';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse();
    const adapter = this.adapterHost.httpAdapter;

    if (!(exception instanceof HttpException)) {
      this.logger.error(exception instanceof Error ? exception.stack : exception);
      adapter.reply(
        response,
        { statusCode: 500, code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' },
        500,
      );
      return;
    }

    const statusCode = exception.getStatus();
    const body = exception.getResponse();
    const detail = typeof body === 'string' ? body : (body as { message?: unknown }).message;
    const message = Array.isArray(detail)
      ? detail.join('. ')
      : typeof detail === 'string' ? detail : exception.message;
    const code = exception instanceof ApiException
      ? exception.code
      : statusCode === HttpStatus.BAD_REQUEST ? 'VALIDATION_ERROR' : HttpStatus[statusCode];

    adapter.reply(response, { statusCode, code, message }, statusCode);
  }
}
