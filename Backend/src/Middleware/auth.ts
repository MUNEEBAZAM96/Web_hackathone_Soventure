import type { Request, Response, NextFunction } from 'express'
import { verifyToken } from '../utils/jwt.ts'
import { env } from '../../env.ts'

// AuthenticatedRequest type - user is guaranteed to exist
export interface AuthenticatedRequest extends Request {
  user: {
    id: string
    email?: string
    username?: string
  }
}

// Middleware function
export const authenticateToken = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' })
    }

    const token = authHeader.split(' ')[1]

    if (!env.JWT_SECRET) {
      console.error('❌ JWT_SECRET is not set in environment variables.')
      return res.status(500).json({ error: 'Server configuration error' })
    }

    // Verify token using jose
    const decoded = await verifyToken(token)

    // Attach user info to request
    req.user = {
      id: decoded.id,
      email: decoded.email,
      username: decoded.username,
    }

    next()
  } catch (error) {
    console.error('Auth middleware error:', error)
    res.status(401).json({ error: 'Invalid or expired token' })
  }
}

// Alias for backward compatibility
export const authenticate = authenticateToken
