import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Add token to requests if available
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Handle response errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

// Auth API
export const authAPI = {
  register: async (data: {
    email: string
    username: string
    password: string
    firstName?: string
    lastName?: string
  }) => {
    const response = await api.post('/auth/register', data)
    if (response.data.token) {
      localStorage.setItem('token', response.data.token)
      localStorage.setItem('user', JSON.stringify(response.data.user))
    }
    return response.data
  },

  login: async (data: { email: string; password: string }) => {
    const response = await api.post('/auth/login', data)
    if (response.data.token) {
      localStorage.setItem('token', response.data.token)
      localStorage.setItem('user', JSON.stringify(response.data.user))
    }
    return response.data
  },

  logout: () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
  },
}

// Habits API
export const habitsAPI = {
  getAll: async () => {
    const response = await api.get('/habits')
    return response.data
  },

  getById: async (id: string) => {
    const response = await api.get(`/habits/${id}`)
    return response.data
  },

  create: async (data: {
    name: string
    description?: string
    frequency: 'daily' | 'weekly' | 'monthly'
    targetCount?: number
    tagIds?: string[]
  }) => {
    const response = await api.post('/habits', data)
    return response.data
  },

  update: async (id: string, data: {
    name?: string
    description?: string
    frequency?: 'daily' | 'weekly' | 'monthly'
    targetCount?: number
    isActive?: boolean
    tagIds?: string[]
    tags?: string[]
  }) => {
    const response = await api.put(`/habits/${id}`, data)
    return response.data
  },

  delete: async (id: string) => {
    const response = await api.delete(`/habits/${id}`)
    return response.data
  },
}

// User Profile API
export const userAPI = {
  getProfile: async () => {
    const response = await api.get('/users/profile')
    return response.data
  },

  updateProfile: async (data: {
    firstName?: string
    lastName?: string
    username?: string
  }) => {
    const response = await api.put('/users/profile', data)
    return response.data
  },
}

// Upload API
export const uploadAPI = {
  uploadProfileImage: async (file: File) => {
    const formData = new FormData()
    formData.append('image', file)
    
    const response = await api.post('/upload/upload-profile', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return response.data
  },

  deleteProfileImage: async (publicId: string) => {
    const response = await api.delete('/upload/delete-image', {
      data: { publicId },
    })
    return response.data
  },
}

export default api


