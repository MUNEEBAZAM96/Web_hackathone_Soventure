import { SignJWT, jwtVerify } from 'jose'
import { createSecretKey } from 'crypto'
import env from '../../env.ts'

// Types
export interface JwtPayload {
  id: string
  email: string
  username: string
}

// Generate JWT
export const generateToken = async (payload: JwtPayload): Promise<string> => {
  const secretKey = createSecretKey(env.JWT_SECRET, 'utf-8')

  const token = await new SignJWT({
    id: payload.id,
    email: payload.email,
    username: payload.username,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(env.JWT_EXPIRES_IN || '7d')
    .sign(secretKey)

  return token
}

// Verify JWT
export const verifyToken = async (token: string): Promise<JwtPayload> => {
  const secretKey = createSecretKey(env.JWT_SECRET, 'utf-8')

  const { payload } = await jwtVerify(token, secretKey)

  // Ensure payload has the required fields
  if (
    typeof payload.id !== 'string' ||
    typeof payload.email !== 'string' ||
    typeof payload.username !== 'string'
  ) {
    throw new Error('Invalid token payload')
  }

  return {
    id: payload.id,
    email: payload.email,
    username: payload.username,
  }
}
