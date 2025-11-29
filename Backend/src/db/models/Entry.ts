import mongoose, { Schema, Document } from 'mongoose'

export interface IEntry extends Document {
  _id: mongoose.Types.ObjectId
  habitId: mongoose.Types.ObjectId
  completionDate: Date
  note?: string
  createdAt: Date
}

const entrySchema = new Schema<IEntry>(
  {
    habitId: {
      type: Schema.Types.ObjectId,
      ref: 'Habit',
      required: [true, 'Habit ID is required'],
    },
    completionDate: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
)

// Index for faster queries
entrySchema.index({ habitId: 1 })
entrySchema.index({ habitId: 1, completionDate: -1 })

export const Entry = mongoose.model<IEntry>('Entry', entrySchema)
export default Entry

