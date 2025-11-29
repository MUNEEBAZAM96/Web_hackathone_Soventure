import type { Request, Response, NextFunction } from 'express'
import type { AuthenticatedRequest } from '../Middleware/auth.ts'
import type { CustomError } from '../Middleware/errorHandler.ts'
import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import { generateToken } from '../utils/jwt.ts'
import { User } from '../db/models/index.ts'
import { env } from '../../env.ts'

// ---------------------------
// REGISTER CONTROLLER
// ---------------------------
export const register = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { email, username, password, firstName, lastName } = req.body

    // Check if user already exists using MongoDB aggregation for efficiency
    const existingUser = await User.findOne({
      $or: [
        { email: email.toLowerCase().trim() },
        { username: username.trim() },
      ],
    }).select('email username')

    if (existingUser) {
      const field = existingUser.email === email.toLowerCase() ? 'email' : 'username'
      const error = new Error(`${field.charAt(0).toUpperCase() + field.slice(1)} already exists`) as CustomError
      error.status = 400
      error.name = 'ValidationError'
      return next(error)
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, env.BCRYPT_ROUNDS)

    // Create user using Mongoose document (better for validation)
    const newUser = new User({
      email: email.toLowerCase().trim(),
      username: username.trim(),
      password: hashedPassword,
      firstName: firstName?.trim(),
      lastName: lastName?.trim(),
    })

    // Save user (triggers validation)
    await newUser.save()

    // Generate JWT token
    const token = await generateToken({
      id: newUser._id.toString(),
      email: newUser.email,
      username: newUser.username,
    })

    // Return user without password
    res.status(201).json({
      message: 'User registered successfully',
      user: {
        id: newUser._id.toString(),
        email: newUser.email,
        username: newUser.username,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
        profileImage: newUser.profileImage,
        createdAt: newUser.createdAt,
      },
      token,
    })
  } catch (error: any) {
    // Handle MongoDB duplicate key error (E11000)
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0]
      const customError = new Error(
        `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`
      ) as CustomError
      customError.status = 400
      customError.name = 'ValidationError'
      return next(customError)
    }

    // Handle Mongoose validation errors
    if (error.name === 'ValidationError') {
      const customError = new Error(
        Object.values(error.errors)
          .map((err: any) => err.message)
          .join(', ')
      ) as CustomError
      customError.status = 400
      customError.name = 'ValidationError'
      return next(customError)
    }

    next(error)
  }
}

// ---------------------------
// LOGIN CONTROLLER
// ---------------------------
export const login = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      const error = new Error('Email and password are required') as CustomError
      error.status = 400
      error.name = 'ValidationError'
      return next(error)
    }

    // Find user by email (case-insensitive search)
    // Explicitly select password field for comparison
    const user = await User.findOne({
      email: email.toLowerCase().trim(),
    }).select('+password')

    if (!user) {
      // Don't reveal if email exists (security best practice)
      const error = new Error('Invalid credentials') as CustomError
      error.status = 401
      error.name = 'UnauthorizedError'
      return next(error)
    }    

    // Compare password using bcrypt
    const isPasswordValid = await bcrypt.compare(password, user.password)

    if (!isPasswordValid) {
      const error = new Error('Invalid credentials') as CustomError
      error.status = 401
      error.name = 'UnauthorizedError'
      return next(error)
    }

    // Generate JWT token
    const token = await generateToken({
      id: user._id.toString(),
      email: user.email,
      username: user.username,
    })

    // Update last login (optional - you can add this field to User model)
    // await User.findByIdAndUpdate(user._id, { lastLogin: new Date() })

    // Return user without password
    res.status(200).json({
      message: 'Login successful',
      user: {
        id: user._id.toString(),
        email: user.email,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        profileImage: user.profileImage,
        createdAt: user.createdAt,
      },
      token,
    })
  } catch (error) {
    next(error)
  }
}

// ---------------------------
// VERIFY TOKEN (Optional - for token validation)
// ---------------------------
export const verifyToken = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    // This would typically be handled by auth middleware
    // But can be used as a standalone endpoint to verify token validity
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      const error = new Error('No token provided') as CustomError
      error.status = 401
      error.name = 'UnauthorizedError'
      return next(error)
    }

    // Token is verified in middleware, so if we reach here, it's valid
    res.status(200).json({
      message: 'Token is valid',
      valid: true,
    })
  } catch (error) {
    next(error)
  }
}

// ---------------------------
// GET CURRENT USER (Optional - for profile endpoint)
// ---------------------------
export const getCurrentUser = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = req.user.id

    const user = await User.findById(userId).select('-password').lean()

    if (!user) {
      const error = new Error('User not found') as CustomError
      error.status = 404
      return next(error)
    }

    res.status(200).json({
      user: {
        id: user._id.toString(),
        email: user.email,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName,
        profileImage: user.profileImage,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    })
  } catch (error) {
    next(error)
  }
}
