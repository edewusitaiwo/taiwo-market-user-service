import dotenv from 'dotenv';
dotenv.config();

import app from './app.js';
import connectDB from './dev-data/db.js';
import { connectRabbitMQ } from './utils/rabbitmq.js';

const PORT = process.env.PORT || 3001;

const startServer = async () => {
  app.listen(PORT, () => {
    console.log(`User Service running on port ${PORT}`);
  });

  await connectDB();
  await connectRabbitMQ();
};

startServer();
