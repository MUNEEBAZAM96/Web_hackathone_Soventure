import { Router } from 'express'
import type { Response, NextFunction } from 'express'
import type { AuthenticatedRequest } from '../Middleware/auth.ts'
import type { CustomError } from '../Middleware/errorHandler.ts'
import { validateBody } from '../Middleware/Validation.ts'
import upload from '../Middleware/upload.ts'
import cloudinary from '../config/cloudinary.ts'
import { User } from '../db/models/index.ts'
import { z } from 'zod'

const router = Router()

// Validation schema
const deleteImageSchema = z.object({
  publicId: z.string().min(1, 'Public ID is required'),
})

// POST /api/upload/upload-profile
router.post(
  '/upload-profile',
  upload.single('image'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        const error = new Error('No image file provided') as CustomError
        error.status = 400
        error.name = 'ValidationError'
        return next(error)
      }

      const userId = req.user.id

      // multer-storage-cloudinary stores Cloudinary response in req.file
      // The response structure can vary, so we check multiple possible fields
      const file = req.file as any

      // Log the actual structure for debugging
      console.log('=== Cloudinary Upload Response ===')
      console.log('File object:', JSON.stringify(file, null, 2))
      console.log('File keys:', Object.keys(file))
      console.log('File.path:', file.path)
      console.log('File.filename:', file.filename)
      console.log('File.secure_url:', file.secure_url)
      console.log('File.public_id:', file.public_id)
      console.log('==================================')

      // Extract URL - multer-storage-cloudinary typically stores secure_url in 'path'
      const imageUrl = file.path || file.secure_url || file.url || file.secureUrl

      // Extract public_id - typically stored in 'filename' or 'public_id'
      // Note: filename may include folder path like "myApp/xyz123" which is correct
      const publicId = file.filename || file.public_id || file.publicId

      if (!imageUrl || !publicId) {
        console.error('❌ Failed to extract Cloudinary data from file object')
        console.error('Available fields:', {
          path: file.path,
          filename: file.filename,
          secure_url: file.secure_url,
          public_id: file.public_id,
          url: file.url,
          originalname: file.originalname,
          mimetype: file.mimetype,
          size: file.size,
          allKeys: Object.keys(file),
        })
        
        const error = new Error(
          `Failed to get image URL or public ID from Cloudinary. Path: ${file.path}, Filename: ${file.filename}`
        ) as CustomError
        error.status = 500
        return next(error)
      }

      console.log('✅ Successfully extracted:', { imageUrl, publicId })

      // Get current user to check for existing profile image
      const user = await User.findById(userId)

      if (!user) {
        const error = new Error('User not found') as CustomError
        error.status = 404
        return next(error)
      }

      // Delete old profile image from Cloudinary if exists
      if (user.profileImage?.publicId) {
        try {
          await cloudinary.uploader.destroy(user.profileImage.publicId)
        } catch (error) {
          console.error('Error deleting old profile image:', error)
          // Continue even if deletion fails
        }
      }

      // Update user profile image in MongoDB
      user.profileImage = {
        url: imageUrl,
        publicId: publicId,
      }

      await user.save()

      res.status(200).json({
        message: 'Image uploaded successfully',
        url: imageUrl,
        publicId: publicId,
      })
    } catch (error) {
      next(error)
    }
  }
)

// DELETE /api/upload/delete-image
router.delete(
  '/delete-image',
  validateBody(deleteImageSchema),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { publicId } = req.body

      const userId = req.user.id

      // Find user and verify they own this image
      const user = await User.findById(userId)

      if (!user) {
        const error = new Error('User not found') as CustomError
        error.status = 404
        return next(error)
      }

      // Verify the publicId belongs to this user
      if (user.profileImage?.publicId !== publicId) {
        const error = new Error('You do not have permission to delete this image') as CustomError
        error.status = 403
        return next(error)
      }

      // Delete image from Cloudinary
      const result = await cloudinary.uploader.destroy(publicId)

      if (result.result === 'ok' || result.result === 'not found') {
        // Remove profile image from user document
        user.profileImage = undefined
        await user.save()

        res.status(200).json({
          message: 'Image deleted successfully',
        })
      } else {
        const error = new Error('Failed to delete image from Cloudinary') as CustomError
        error.status = 500
        return next(error)
      }
    } catch (error) {
      next(error)
    }
  }
)

export default router

