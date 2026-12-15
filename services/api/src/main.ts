import { NestFactory } from '@nestjs/core';
import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  ValidationPipe,
} from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import {
  assertProductionCorsOrigins,
  hasWildcardCorsOrigin,
  isCorsOriginAllowed,
  parseCorsOrigins,
  type AllowedOrigin,
} from './common/cors-origins';

const REQUIRED_WEB_ORIGINS = [
  'https://tokfriends.vercel.app',
  'https://tok-friends-admin.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

@Catch()
class GlobalCorsExceptionFilter implements ExceptionFilter {
  constructor(
    private readonly allowedOrigins: AllowedOrigin[],
    private readonly hasWildcard: boolean,
  ) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    const origin = req?.headers?.origin;
    if (origin && (this.hasWildcard || isCorsOriginAllowed(origin, this.allowedOrigins))) {
      res.setHeader('Access-Control-Allow-Origin', this.hasWildcard ? '*' : origin);
      if (!this.hasWildcard) {
        res.setHeader('Access-Control-Allow-Credentials', 'true');
      }
      res.setHeader('Vary', 'Origin');
    }

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : null;

    if (exceptionResponse && typeof exceptionResponse === 'object') {
      return res.status(status).json(exceptionResponse);
    }

    return res.status(status).json({
      statusCode: status,
      message:
        typeof exceptionResponse === 'string'
          ? exceptionResponse
          : (exception as any)?.message || 'Internal server error',
      path: req?.url,
    });
  }
}

function withPrefix(prefix: string, url: string) {
  if (!url) return prefix;
  return `${prefix}${url.startsWith('/') ? '' : '/'}${url}`;
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    }),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = Number(process.env.PORT) || 4000;
  const isProduction = process.env.NODE_ENV === 'production';
  const corsOriginEnv = process.env.CORS_ORIGIN?.trim();

  const parsedOrigins = parseCorsOrigins(corsOriginEnv);

  assertProductionCorsOrigins(
    corsOriginEnv,
    isProduction,
    parsedOrigins,
  );
  const hasWildcard = hasWildcardCorsOrigin(parsedOrigins);
  const allowedOrigins: AllowedOrigin[] = hasWildcard
    ? parsedOrigins
    : Array.from(new Set([...parsedOrigins, ...REQUIRED_WEB_ORIGINS]));

  app.useGlobalFilters(new GlobalCorsExceptionFilter(allowedOrigins, hasWildcard));

  app.enableCors({
    origin: (origin, callback) => {
      // 서버간 통신/헬스체크 등 Origin 없는 요청 허용
      if (!origin) return callback(null, true);
      if (isCorsOriginAllowed(origin, allowedOrigins)) return callback(null, true);
      callback(new Error(`CORS blocked: ${origin}`), false);
    },
    credentials: !hasWildcard,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: [],
    maxAge: 600,
  });

  const globalPrefix = process.env.API_PREFIX ?? 'v1';
  const prefixPath = `/${globalPrefix}`;
  const legacyBypassPrefixes = ['/socket.io'];

  app.setGlobalPrefix(globalPrefix);

  app.use((req: Request, res: Response, next) => {
    const path = req.path ?? req.url;
    if (path.startsWith(prefixPath)) return next();
    if (path === '/') return next();
    if (legacyBypassPrefixes.some((legacy) => path.startsWith(legacy))) return next();

    const target = withPrefix(prefixPath, req.originalUrl ?? req.url ?? '');

    if (req.method === 'GET' || req.method === 'HEAD') {
      return res.redirect(308, target);
    }

    req.url = withPrefix(prefixPath, req.url ?? '');
    return next();
  });

  if (!isProduction) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Tok Friends API')
      .setDescription('HTTP API for the Tok Friends clients.')
      .setVersion('1.0.0')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
      .build();

    const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig, {
      deepScanRoutes: true,
    });

    SwaggerModule.setup('docs', app, swaggerDocument, {
      jsonDocumentUrl: 'docs-json',
      useGlobalPrefix: true,
      swaggerOptions: { persistAuthorization: true },
    });
  }

  await app.listen(port, '0.0.0.0');
  // eslint-disable-next-line no-console
  console.log(`API listening on 0.0.0.0:${port}`);
}
bootstrap();
