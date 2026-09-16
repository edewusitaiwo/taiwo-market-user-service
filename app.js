import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import compression from 'compression';

import userRouter from './routes.js';
import globalErrorHandler from './errorController.js';
import path from 'path';
import cors from 'cors';

const app = express();

// const allowedOrigins = ['http://localhost:5173', 'http://localhost:5174'];

// app.use(
//   cors({
//     origin: function (origin, callback) {
//       if (!origin || allowedOrigins.indexOf(origin) !== -1) {
//         callback(null, true);
//       } else {
//         callback(new Error('Not allowed by CORS'));
//       }
//     },
//     credentials: true,
//     methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS', 'PUT'],
//     allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
//   }),
// );

// app.use(
//   cors({
//     origin: ['http://localhost:5173', 'http://localhost:5174'],
//     credentials: true,
//   }),
// );

app.use(cors());

app.use('/image', express.static(path.join(process.cwd(), 'image')));
app.use(express.json());
app.use(express.json());
app.use(helmet());
app.use(morgan('dev'));
app.use(compression());

app.use('/api/v1/users', userRouter);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
});
app.use(limiter);

app.use(globalErrorHandler);

app.get('/', (req, res) => {
  res.json({
    message: 'User Service is running',
  });
});

export default app;
