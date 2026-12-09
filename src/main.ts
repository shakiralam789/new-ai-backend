import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import express from 'express';
import { join } from 'path';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Body parser limit for image uploads
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ limit: '15mb', extended: true }));

  // Static uploads directory
  app.use('/uploads', express.static(join(process.cwd(), 'uploads')));

  // Validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const isProduction = process.env.NODE_ENV === 'production';

  // CORS: browsers may call the API only from the configured frontend origin(s)
  // (comma-separated FRONTEND_URL). Any localhost port is also allowed outside production.
  const allowedOrigins = new Set(
    (process.env.FRONTEND_URL || '')
      .split(',')
      .map((o) => o.trim().replace(/\/+$/, ''))
      .filter(Boolean),
  );
  if (isProduction && allowedOrigins.size === 0) {
    throw new Error('FRONTEND_URL must be set in production so CORS can allow the frontend origin.');
  }
  const localhostOrigin = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      // No Origin header means a non-browser client (curl, server-to-server); CORS doesn't apply.
      if (!origin) return callback(null, true);
      callback(null, allowedOrigins.has(origin) || (!isProduction && localhostOrigin.test(origin)));
    },
    credentials: true,
  });

  // Swagger: on by default in development, off in production unless ENABLE_SWAGGER=true.
  const swaggerEnabled = !isProduction || process.env.ENABLE_SWAGGER === 'true';
  if (swaggerEnabled) {
    const config = new DocumentBuilder()
      .setTitle('Bangladesh Intelligence Radar API')
      .setDescription('API for the Bangladesh Intelligence Radar platform')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = process.env.PORT || 4000;
  await app.listen(port);
  console.log(`🚀 Backend running on http://localhost:${port}`);
  if (swaggerEnabled) {
    console.log(`📚 Swagger docs at http://localhost:${port}/api/docs`);
  }
}

bootstrap();
