import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { habitsAPI } from '../services/api'

interface Habit {
  id: string
  name: string
  description?: string
  frequency: 'daily' | 'weekly' | 'monthly'
  targetCount: number
  isActive: boolean
  createdAt: string
  tags?: Array<{ id: string; name: string; color: string }>
}

export default function Habits() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [habits, setHabits] = useState<Habit[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    frequency: 'daily' as 'daily' | 'weekly' | 'monthly',
    targetCount: 1,
  })

  useEffect(() => {
    loadHabits()
  }, [])

  const loadHabits = async () => {
    try {
      setLoading(true)
      const data = await habitsAPI.getAll()
      setHabits(data.habits || [])
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load habits')
    } finally {
      setLoading(false)
    }
  }

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target
    setFormData({
      ...formData,
      [name]: name === 'targetCount' ? parseInt(value) || 1 : value,
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('') // Clear previous errors
    try {
      if (editingHabit) {
        // Use id or _id for compatibility
        const habitId = editingHabit.id || (editingHabit as any)._id
        if (!habitId) {
          setError('Invalid habit ID')
          return
        }
        await habitsAPI.update(habitId, formData)
      } else {
        await habitsAPI.create(formData)
      }
      setShowForm(false)
      setEditingHabit(null)
      setFormData({ name: '', description: '', frequency: 'daily', targetCount: 1 })
      await loadHabits()
    } catch (err: any) {
      console.error('Error saving habit:', err)
      const errorMessage = err.response?.data?.error || err.message || 'Failed to save habit'
      setError(errorMessage)
    }
  }

  const handleEdit = (habit: Habit) => {
    setEditingHabit(habit)
    setFormData({
      name: habit.name,
      description: habit.description || '',
      frequency: habit.frequency,
      targetCount: habit.targetCount,
    })
    setShowForm(true)
  }

  const handleDelete = async (habit: Habit) => {
    if (!confirm('Are you sure you want to delete this habit?')) return
    try {
      const habitId = habit.id || (habit as any)._id
      if (!habitId) {
        setError('Invalid habit ID')
        return
      }
      await habitsAPI.delete(habitId)
      await loadHabits()
    } catch (err: any) {
      console.error('Error deleting habit:', err)
      setError(err.response?.data?.error || 'Failed to delete habit')
    }
  }

  const handleCancel = () => {
    setShowForm(false)
    setEditingHabit(null)
    setFormData({ name: '', description: '', frequency: 'daily', targetCount: 1 })
  }

  return (
    <div className="habits-container">
      <header className="header">
        <h1>My Habits</h1>
        <div className="header-actions">
          <div className="user-info">
            {user?.profileImage?.url && (
              <img
                src={user.profileImage.url}
                alt="Profile"
                className="header-avatar"
                onClick={() => navigate('/profile')}
                style={{ cursor: 'pointer' }}
              />
            )}
            <span>Welcome, {user?.username || user?.email}</span>
          </div>
          <button onClick={() => navigate('/profile')} className="btn-secondary">
            Profile
          </button>
          <button onClick={logout} className="btn-secondary">
            Logout
          </button>
        </div>
      </header>

      {error && <div className="error-message">{error}</div>}

      {!showForm && (
        <button onClick={() => setShowForm(true)} className="btn-primary standalone">
          Add New Habit
        </button>
      )}

      {showForm && (
        <div className="habit-form-card">
          <h2>{editingHabit ? 'Edit Habit' : 'Create New Habit'}</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="name">Habit Name *</label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                maxLength={100}
              />
            </div>
            <div className="form-group">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows={3}
              />
            </div>
            <div className="form-group">
              <label htmlFor="frequency">Frequency *</label>
              <select
                id="frequency"
                name="frequency"
                value={formData.frequency}
                onChange={handleChange}
                required
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="targetCount">Target Count</label>
              <input
                type="number"
                id="targetCount"
                name="targetCount"
                value={formData.targetCount}
                onChange={handleChange}
                min={1}
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn-primary">
                {editingHabit ? 'Update' : 'Create'}
              </button>
              <button type="button" onClick={handleCancel} className="btn-secondary">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="loading">Loading habits</div>
      ) : habits.length === 0 ? (
        <div className="empty-state">
          <p>No habits yet. Create your first habit to get started!</p>
        </div>
      ) : (
        <div className="habits-grid">
          {habits.map((habit) => (
            <div key={habit.id || (habit as any)._id} className="habit-card">
              <div className="habit-header">
                <h3>{habit.name}</h3>
                <span className={`badge ${habit.isActive ? 'active' : 'inactive'}`}>
                  {habit.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              {habit.description && <p className="habit-description">{habit.description}</p>}
              <div className="habit-details">
                <span className="detail-item">
                  <strong>Frequency:</strong> <span style={{ textTransform: 'capitalize' }}>{habit.frequency}</span>
                </span>
                <span className="detail-item">
                  <strong>Target:</strong> {habit.targetCount} {habit.targetCount === 1 ? 'time' : 'times'} per {habit.frequency}
                </span>
              </div>
              {habit.tags && habit.tags.length > 0 && (
                <div className="habit-tags">
                  {habit.tags.map((tag, index) => (
                    <span 
                      key={tag.id || index} 
                      className="tag" 
                      style={{ 
                        backgroundColor: typeof tag === 'string' ? '#667eea' : (tag.color || '#667eea')
                      }}
                    >
                      {typeof tag === 'string' ? tag : tag.name}
                    </span>
                  ))}
                </div>
              )}
              <div className="habit-actions">
                <button onClick={() => handleEdit(habit)} className="btn-edit">
                  Edit
                </button>
                <button onClick={() => handleDelete(habit)} className="btn-delete">
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}


