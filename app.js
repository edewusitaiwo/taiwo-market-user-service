import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import compression from 'compression';
import userRouter from './routes.js';
import globalErrorHandler from './errorController.js';
import path from 'path';
import cors from 'cors';
import cookieParser from 'cookie-parser';

const app = express();

app.use(cookieParser());

const allowedOrigins = ['http://localhost:5173', `${process.env.FRONTEND_URL}`];

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.indexOf(origin) !== -1) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

app.options('/*path', cors());

app.use('/image', express.static(path.join(process.cwd(), 'image')));
app.use(express.json());
app.use(express.json());
app.use(helmet());
app.use(morgan('dev'));
app.use(compression());

app.use('/api/v1/users', userRouter);

// const limiter = rateLimit({
//   windowMs: 15 * 60 * 1000,
//   max: 100,
// });
// app.use(limiter);

app.use(globalErrorHandler);

app.get('/', (req, res) => {
  res.json({
    message: 'User Service is running',
  });
});

export default app;
