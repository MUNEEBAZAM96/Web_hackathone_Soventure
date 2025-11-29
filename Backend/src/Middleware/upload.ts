import multer from 'multer'
import { CloudinaryStorage } from 'multer-storage-cloudinary'
import cloudinary from '../config/cloudinary.ts'
import type { Params } from 'multer-storage-cloudinary'

// Configure Cloudinary Storage
// multer-storage-cloudinary automatically attaches Cloudinary response to req.file
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'myApp',
    allowed_formats: ['jpg', 'jpeg', 'png'],
    transformation: [
      {
        width: 500,
        height: 500,
        crop: 'limit',
      },
    ],
  } as Params,
})

// File filter to restrict file types
const fileFilter = (
  req: any,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png']
  
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true)
  } else {
    cb(new Error('Invalid file type. Only JPEG, JPG, and PNG images are allowed.'))
  }
}

// Configure multer
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
})

export default upload

