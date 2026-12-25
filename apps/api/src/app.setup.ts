import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { SESSION_COOKIE } from './auth/tokens.js';
import { QueryFailedFilter } from './common/query-failed.filter.js';
import type { AppConfig } from './config/config.js';

export function buildOpenApi(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Cruxbook API')
    .setDescription(
      'REST API for Cruxbook, a climbing logbook: locations (gyms and crags), climbs (boulders ' +
        'and routes graded in V, Font, YDS or French), sessions and ticks with replayed ascent ' +
        'styles, a grade pyramid and weekly streaks. Authentication is a session cookie ' +
        `(\`${SESSION_COOKIE}\`) set by /api/auth/login or /api/auth/register.`,
    )
    .setVersion('0.1.0')
    .setLicense('MIT', 'https://opensource.org/licenses/MIT')
    .addCookieAuth(SESSION_COOKIE)
    .addServer('http://localhost:3000', 'Local API')
    .build();
  return SwaggerModule.createDocument(app, config);
}

/** Shared HTTP setup for main.ts, the integration tests and the OpenAPI export. */
export function configureApp(app: INestApplication, config: AppConfig): INestApplication {
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      stopAtFirstError: true,
    }),
  );
  app.useGlobalFilters(new QueryFailedFilter());
  if (config.corsOrigins.length > 0) {
    app.enableCors({ origin: config.corsOrigins, credentials: true });
  }
  app.enableShutdownHooks();
  return app;
}
