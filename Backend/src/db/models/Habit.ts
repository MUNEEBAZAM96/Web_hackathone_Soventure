import mongoose, { Schema, Document } from 'mongoose'

export interface IHabit extends Document {
  _id: mongoose.Types.ObjectId
  userId: mongoose.Types.ObjectId
  name: string
  description?: string
  frequency: 'daily' | 'weekly' | 'monthly'
  targetCount: number
  isActive: boolean
  tags: string[]
  createdAt: Date
  updatedAt: Date
}

const habitSchema = new Schema<IHabit>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
    },
    name: {
      type: String,
      required: [true, 'Habit name is required'],
      trim: true,
      maxlength: [100, 'Habit name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
    },
    frequency: {
      type: String,
      enum: ['daily', 'weekly', 'monthly'],
      required: [true, 'Frequency is required'],
    },
    targetCount: {
      type: Number,
      default: 1,
      min: [1, 'Target count must be at least 1'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    tags: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
)
// Index for faster queries
habitSchema.index({ userId: 1 })
habitSchema.index({ userId: 1, isActive: 1 })

export const Habit = mongoose.model<IHabit>('Habit', habitSchema)
export default Habit

