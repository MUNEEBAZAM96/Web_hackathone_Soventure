import { Router } from 'express'
import {
  createHabit,
  getUserHabits,
  getHabitById,
  updateHabit,
  deleteHabit,
  completeHabit,
  getHabitEntries,
  getHabitStats,
} from '../Controllers/habit_controller.ts'
import { authenticateToken } from '../Middleware/auth.ts'
import { validateBody, validateParams } from '../Middleware/Validation.ts'
import { z } from 'zod'

const router = Router()

// Apply authentication to all routes
router.use(authenticateToken)

// Validation schemas
const createHabitSchema = z.object({
  name: z.string().min(1, 'Habit name is required').max(100, 'Name too long'),
  description: z.string().optional(),
  frequency: z.enum(['daily', 'weekly', 'monthly'], {
    message: 'Frequency must be daily, weekly, or monthly',
  }),
  targetCount: z.number().int().positive().optional().default(1),
  tags: z.array(z.string()).optional(),
  tagIds: z.array(z.string()).optional(), // Accept tagIds for frontend compatibility
})

const updateHabitSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().optional(),
  frequency: z.enum(['daily', 'weekly', 'monthly']).optional(),
  targetCount: z.number().int().positive().optional(),
  isActive: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  tagIds: z.array(z.string()).optional(), // Accept tagIds for frontend compatibility
})

const mongoIdSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format'),
})

// Stats route (must be before /:id to avoid conflict)
router.get('/stats', getHabitStats)

// CRUD Routes
router.get('/', getUserHabits)
router.get('/:id', validateParams(mongoIdSchema), getHabitById)
router.post('/', validateBody(createHabitSchema), createHabit)
router.put(
  '/:id',
  validateParams(mongoIdSchema),
  validateBody(updateHabitSchema),
  updateHabit
)
router.delete('/:id', validateParams(mongoIdSchema), deleteHabit)

// Habit completion routes
router.post(
  '/:id/complete',
  validateParams(mongoIdSchema),
  validateBody(z.object({ note: z.string().optional() })),
  completeHabit
)

router.get(
  '/:id/entries',
  validateParams(mongoIdSchema),
  getHabitEntries
)

export default router

