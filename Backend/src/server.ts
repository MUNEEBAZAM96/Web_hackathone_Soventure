import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import { isTest } from '../env.ts'

import userRouter from './Router/User_Route.ts'
import habitRouter from './Router/habit_Routes.ts'
import authRouter from './Router/Auth_Routes.ts'
import uploadRouter from './Router/upload_Routes.ts'
import { errorHandler, notFound } from './Middleware/errorHandler.ts'
import { authenticateToken } from './Middleware/auth.ts'

const app = express()

// Regular middleware
app.use(helmet())
app.use(
  morgan('dev', {
    skip: () => isTest(),
  })
)
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
)

// Basic route to check server status
app.get('/', (req, res) => {
  res.status(200).json({ message: 'Habit Tracker API is running' })
})

// API Routes
app.use('/api/users', userRouter)
app.use('/api/habits', habitRouter)
app.use('/api/auth', authRouter)
app.use('/api/upload', authenticateToken, uploadRouter)

// 404 handler - MUST come after all valid routes
app.use(notFound)

// Global error handler - MUST be last
app.use(errorHandler)

export default app
