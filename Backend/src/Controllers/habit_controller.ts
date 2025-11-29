import type { Response, NextFunction } from 'express'
import type { AuthenticatedRequest } from '../Middleware/auth.ts'
import type { CustomError } from '../Middleware/errorHandler.ts'
import mongoose from 'mongoose'
import { Habit, Entry } from '../db/models/index.ts'

// Helper to convert string to ObjectId
const toObjectId = (id: string) => new mongoose.Types.ObjectId(id)

// ---------------------------
// CREATE HABIT
// ---------------------------
export const createHabit = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { name, description, frequency, targetCount, tags, tagIds } = req.body
    const userId = toObjectId(req.user!.id)

    // Handle both tags and tagIds (tagIds is converted to tags array)
    const habitTags = tags || tagIds || []

    const newHabit = new Habit({
      userId,
      name,
      description,
      frequency,
      targetCount: targetCount || 1,
      tags: Array.isArray(habitTags) ? habitTags : [],
    })

    await newHabit.save()

    // Transform response to include id field
    res.status(201).json({
      message: 'Habit created successfully',
      habit: {
        id: newHabit._id.toString(),
        name: newHabit.name,
        description: newHabit.description,
        frequency: newHabit.frequency,
        targetCount: newHabit.targetCount,
        isActive: newHabit.isActive,
        tags: newHabit.tags || [],
        createdAt: newHabit.createdAt,
        updatedAt: newHabit.updatedAt,
      },
    })
  } catch (error) {
    next(error)
  }
}

// Helper to transform MongoDB document to API format
const transformHabit = (habit: any) => {
  if (!habit) return null
  return {
    id: habit._id?.toString() || habit.id,
    ...habit,
    _id: undefined, // Remove _id from response
  }
}

// ---------------------------
// GET ALL USER HABITS
// ---------------------------
export const getUserHabits = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = toObjectId(req.user!.id)

    const habits = await Habit.find({ userId })
      .sort({ createdAt: -1 })
      .lean()

    // Transform habits to include id field
    const transformedHabits = habits.map((habit) => ({
      id: habit._id.toString(),
      name: habit.name,
      description: habit.description,
      frequency: habit.frequency,
      targetCount: habit.targetCount,
      isActive: habit.isActive,
      tags: habit.tags || [],
      createdAt: habit.createdAt,
      updatedAt: habit.updatedAt,
    }))

    res.json({
      habits: transformedHabits,
    })
  } catch (error) {
    next(error)
  }
}

// ---------------------------
// GET HABIT BY ID
// ---------------------------
export const getHabitById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params
    const userId = toObjectId(req.user!.id)
    const habitId = toObjectId(id)

    // Use aggregation to get habit with entries in one query
    const result = await Habit.aggregate([
      {
        $match: {
          _id: habitId,
          userId,
        },
      },
      {
        $lookup: {
          from: 'entries',
          localField: '_id',
          foreignField: 'habitId',
          as: 'entries',
          pipeline: [
            { $sort: { completionDate: -1 } },
            { $limit: 10 },
          ],
        },
      },
    ])

    if (!result || result.length === 0) {
      const error = new Error('Habit not found') as CustomError
      error.status = 404
      return next(error)
    }

    // Transform response to include id field
    const habit = result[0]
    res.json({
      habit: {
        id: habit._id.toString(),
        name: habit.name,
        description: habit.description,
        frequency: habit.frequency,
        targetCount: habit.targetCount,
        isActive: habit.isActive,
        tags: habit.tags || [],
        entries: habit.entries || [],
        createdAt: habit.createdAt,
        updatedAt: habit.updatedAt,
      },
    })
  } catch (error) {
    next(error)
  }
}

// ---------------------------
// UPDATE HABIT
// ---------------------------
export const updateHabit = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params
    const userId = toObjectId(req.user!.id)
    
    // Validate ObjectId format
    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = new Error('Invalid habit ID format') as CustomError
      error.status = 400
      return next(error)
    }
    
    const habitId = toObjectId(id)
    
    // Accept both 'tags' and 'tagIds' for compatibility
    const { name, description, frequency, targetCount, isActive, tags, tagIds } = req.body

    // Build update object with only provided fields
    const updateFields: Record<string, any> = {}
    if (name !== undefined) updateFields.name = name
    if (description !== undefined) updateFields.description = description
    if (frequency !== undefined) updateFields.frequency = frequency
    if (targetCount !== undefined) updateFields.targetCount = targetCount
    if (isActive !== undefined) updateFields.isActive = isActive
    
    // Handle both tags and tagIds (tagIds is converted to tags array)
    if (tags !== undefined) {
      updateFields.tags = Array.isArray(tags) ? tags : []
    } else if (tagIds !== undefined) {
      updateFields.tags = Array.isArray(tagIds) ? tagIds : []
    }

    // Check if there are any fields to update
    if (Object.keys(updateFields).length === 0) {
      const error = new Error('No fields provided to update') as CustomError
      error.status = 400
      return next(error)
    }

    const updatedHabit = await Habit.findOneAndUpdate(
      { _id: habitId, userId },
      { $set: updateFields },
      { new: true, runValidators: true }
    ).lean()

    if (!updatedHabit) {
      const error = new Error('Habit not found or you do not have permission to update it') as CustomError
      error.status = 404
      return next(error)
    }

    // Transform response to include id field
    res.json({
      message: 'Habit updated successfully',
      habit: {
        id: updatedHabit._id.toString(),
        name: updatedHabit.name,
        description: updatedHabit.description,
        frequency: updatedHabit.frequency,
        targetCount: updatedHabit.targetCount,
        isActive: updatedHabit.isActive,
        tags: updatedHabit.tags || [],
        createdAt: updatedHabit.createdAt,
        updatedAt: updatedHabit.updatedAt,
      },
    })
  } catch (error: any) {
    // Handle MongoDB CastError (invalid ObjectId)
    if (error.name === 'CastError') {
      const customError = new Error('Invalid habit ID format') as CustomError
      customError.status = 400
      return next(customError)
    }
    
    // Handle validation errors
    if (error.name === 'ValidationError') {
      const customError = new Error(
        Object.values(error.errors || {})
          .map((err: any) => err.message)
          .join(', ') || 'Validation error'
      ) as CustomError
      customError.status = 400
      customError.name = 'ValidationError'
      return next(customError)
    }
    
    console.error('Update habit error:', error)
    next(error)
  }
}

// ---------------------------
// DELETE HABIT
// ---------------------------
export const deleteHabit = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params
    const userId = toObjectId(req.user!.id)
    const habitId = toObjectId(id)

    // Use a session for transaction to ensure atomicity
    const session = await mongoose.startSession()
    
    try {
      session.startTransaction()

      const deletedHabit = await Habit.findOneAndDelete(
        { _id: habitId, userId },
        { session }
      )

      if (!deletedHabit) {
        await session.abortTransaction()
        const error = new Error('Habit not found') as CustomError
        error.status = 404
        return next(error)
      }

      // Delete all entries for this habit
      await Entry.deleteMany({ habitId }, { session })

      await session.commitTransaction()

      res.json({
        message: 'Habit deleted successfully',
      })
    } catch (error) {
      await session.abortTransaction()
      throw error
    } finally {
      session.endSession()
    }
  } catch (error) {
    next(error)
  }
}

// ---------------------------
// COMPLETE HABIT (LOG ENTRY)
// ---------------------------
export const completeHabit = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params
    const { note } = req.body
    const userId = toObjectId(req.user!.id)
    const habitId = toObjectId(id)

    // Verify habit belongs to user
    const habitExists = await Habit.exists({ _id: habitId, userId })

    if (!habitExists) {
      const error = new Error('Habit not found') as CustomError
      error.status = 404
      return next(error)
    }

    // Create entry
    const newEntry = new Entry({
      habitId,
      completionDate: new Date(),
      note: note || null,
    })

    await newEntry.save()

    res.status(201).json({
      message: 'Habit completed successfully',
      entry: newEntry.toObject(),
    })
  } catch (error) {
    next(error)
  }
}

// ---------------------------
// GET HABIT ENTRIES
// ---------------------------
export const getHabitEntries = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { id } = req.params
    const userId = toObjectId(req.user!.id)
    const habitId = toObjectId(id)

    // Verify habit belongs to user
    const habitExists = await Habit.exists({ _id: habitId, userId })

    if (!habitExists) {
      const error = new Error('Habit not found') as CustomError
      error.status = 404
      return next(error)
    }

    const entries = await Entry.find({ habitId })
      .sort({ completionDate: -1 })
      .lean()

    res.json({
      entries,
      count: entries.length,
    })
  } catch (error) {
    next(error)
  }
}

// ---------------------------
// GET HABIT STATS
// ---------------------------
export const getHabitStats = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const userId = toObjectId(req.user!.id)

    const stats = await Habit.aggregate([
      { $match: { userId } },
      {
        $lookup: {
          from: 'entries',
          localField: '_id',
          foreignField: 'habitId',
          as: 'entries',
        },
      },
      {
        $project: {
          name: 1,
          frequency: 1,
          isActive: 1,
          totalCompletions: { $size: '$entries' },
          lastCompleted: { $max: '$entries.completionDate' },
        },
      },
      {
        $group: {
          _id: null,
          totalHabits: { $sum: 1 },
          activeHabits: {
            $sum: { $cond: ['$isActive', 1, 0] },
          },
          totalCompletions: { $sum: '$totalCompletions' },
          habits: { $push: '$$ROOT' },
        },
      },
    ])

    res.json({
      stats: stats[0] || {
        totalHabits: 0,
        activeHabits: 0,
        totalCompletions: 0,
        habits: [],
      },
    })
  } catch (error) {
    next(error)
  }
}


