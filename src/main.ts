import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap() {
  // Crear aplicación HTTP (para API REST)
  const app = await NestFactory.create(AppModule);
  
  // Habilitar CORS
  app.enableCors({
    origin: '*', // En producción, especifica tu dominio
    credentials: true,
  });

  // Conectar microservicio RabbitMQ (para consumir eventos)
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.RMQ,
    options: {
      urls: [process.env.RABBITMQ_URL || 'amqp://localhost:5672'],
      queue: 'notifications_queue',
      queueOptions: {
        durable: true,
      },
    },
  });

  // Iniciar ambos servicios
  await app.startAllMicroservices();
  await app.listen(process.env.PORT || 3003);

  console.log(`
  🚀 Notifications Service is running!
  📡 HTTP API: http://localhost:${process.env.PORT || 3003}
  🔌 WebSocket: ws://localhost:${process.env.PORT || 3003}
  📨 RabbitMQ: Connected to ${process.env.RABBITMQ_URL || 'amqp://localhost:5672'}
  `);
}

bootstrap();