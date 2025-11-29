import { Router } from 'express'
import type { Response, NextFunction } from 'express'
import { authenticateToken, type AuthenticatedRequest } from '../Middleware/auth.ts'
import { getCurrentUser } from '../Controllers/auth_controller.ts'
import { User } from '../db/models/index.ts'
import { validateBody } from '../Middleware/Validation.ts'
import { z } from 'zod'
import type { CustomError } from '../Middleware/errorHandler.ts'

const router = Router()

// Apply authentication to all routes
router.use(authenticateToken)

// Validation schema
const updateProfileSchema = z.object({
  firstName: z.string().max(50).optional(),
  lastName: z.string().max(50).optional(),
  username: z.string().min(3).max(50).optional(),
})

// Get current user profile
router.get('/profile', getCurrentUser)

// Update current user profile
router.put(
  '/profile',
  validateBody(updateProfileSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const userId = req.user.id
      const { firstName, lastName, username } = req.body

      // Check if username is being updated and if it's already taken
      if (username) {
        const existingUser = await User.findOne({
          username: username.trim(),
          _id: { $ne: userId },
        })

        if (existingUser) {
          const error = new Error('Username already taken') as CustomError
          error.status = 400
          error.name = 'ValidationError'
          return next(error)
        }
      }

      const updateFields: Record<string, any> = {}
      if (firstName !== undefined) updateFields.firstName = firstName?.trim()
      if (lastName !== undefined) updateFields.lastName = lastName?.trim()
      if (username !== undefined) updateFields.username = username.trim()

      const updatedUser = await User.findByIdAndUpdate(
        userId,
        { $set: updateFields },
        { new: true, runValidators: true }
      )
        .select('-password')
        .lean()

      if (!updatedUser) {
        const error = new Error('User not found') as CustomError
        error.status = 404
        return next(error)
      }

      res.json({
        message: 'Profile updated successfully',
        user: {
          id: updatedUser._id.toString(),
          email: updatedUser.email,
          username: updatedUser.username,
          firstName: updatedUser.firstName,
          lastName: updatedUser.lastName,
          profileImage: updatedUser.profileImage,
          createdAt: updatedUser.createdAt,
          updatedAt: updatedUser.updatedAt,
        },
      })
    } catch (error: any) {
      if (error.code === 11000) {
        const errorMsg = new Error('Username already taken') as CustomError
        errorMsg.status = 400
        errorMsg.name = 'ValidationError'
        return next(errorMsg)
      }
      next(error)
    }
  }
)

export default router
