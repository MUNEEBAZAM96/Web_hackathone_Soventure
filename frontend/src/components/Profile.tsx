import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { userAPI, uploadAPI } from '../services/api'
import { useNavigate } from 'react-router-dom'

export default function Profile() {
  const { user: authUser, logout, refreshUser } = useAuth()
  const navigate = useNavigate()
  const [user, setUser] = useState(authUser)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [editing, setEditing] = useState(false)
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    username: '',
  })

  useEffect(() => {
    // Use authUser as initial state if available
    if (authUser) {
      setUser(authUser)
      setFormData({
        firstName: authUser.firstName || '',
        lastName: authUser.lastName || '',
        username: authUser.username || '',
      })
    }
    loadProfile()
  }, [authUser])

  const loadProfile = async () => {
    try {
      setLoading(true)
      const data = await userAPI.getProfile()
      setUser(data.user)
      setFormData({
        firstName: data.user.firstName || '',
        lastName: data.user.lastName || '',
        username: data.user.username || '',
      })
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load profile')
    } finally {
      setLoading(false)
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file type
    if (!file.type.match(/^image\/(jpeg|jpg|png)$/)) {
      setError('Please select a valid image file (JPEG, JPG, or PNG)')
      return
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be less than 5MB')
      return
    }

    try {
      setUploading(true)
      setError('')
      const data = await uploadAPI.uploadProfileImage(file)
      setSuccess('Profile image uploaded successfully!')
      await loadProfile() // Reload profile to get updated image
      // Update localStorage and AuthContext
      const updatedUser = { ...user, profileImage: { url: data.url, publicId: data.publicId } }
      localStorage.setItem('user', JSON.stringify(updatedUser))
      refreshUser()
      setTimeout(() => setSuccess(''), 3000)
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to upload image')
    } finally {
      setUploading(false)
    }
  }

  const handleDeleteImage = async () => {
    if (!user?.profileImage?.publicId) return

    if (!confirm('Are you sure you want to delete your profile image?')) return

    try {
      setUploading(true)
      setError('')
      await uploadAPI.deleteProfileImage(user.profileImage.publicId)
      setSuccess('Profile image deleted successfully!')
      await loadProfile()
      // Update localStorage and AuthContext
      const updatedUser = { ...user, profileImage: undefined }
      localStorage.setItem('user', JSON.stringify(updatedUser))
      refreshUser()
      setTimeout(() => setSuccess(''), 3000)
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to delete image')
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    try {
      const data = await userAPI.updateProfile(formData)
      setUser(data.user)
      setEditing(false)
      setSuccess('Profile updated successfully!')
      // Update localStorage with new user data
      const updatedUserData = { ...user, ...data.user }
      localStorage.setItem('user', JSON.stringify(updatedUserData))
      refreshUser() // Update AuthContext
      setTimeout(() => setSuccess(''), 3000)
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to update profile')
    }
  }

  const handleCancel = () => {
    setFormData({
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
      username: user?.username || '',
    })
    setEditing(false)
    setError('')
  }

  if (loading) {
    return (
      <div className="profile-container">
        <div className="loading">Loading profile...</div>
      </div>
    )
  }

  return (
    <div className="profile-container">
      <header className="header">
        <h1>My Profile</h1>
        <div className="header-actions">
          <button onClick={() => navigate('/habits')} className="btn-secondary">
            Back to Habits
          </button>
          <button onClick={logout} className="btn-secondary">
            Logout
          </button>
        </div>
      </header>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">{success}</div>}

      <div className="profile-card">
        {/* Profile Image Section */}
        <div className="profile-image-section">
          <div className="profile-image-wrapper">
            {user?.profileImage?.url ? (
              <img
                src={user.profileImage.url}
                alt="Profile"
                className="profile-image"
              />
            ) : (
              <div className="profile-image-placeholder">
                {user?.firstName?.[0] || user?.username?.[0] || 'U'}
              </div>
            )}
            {uploading && (
              <div className="upload-overlay">
                <div className="spinner"></div>
              </div>
            )}
          </div>
          <div className="profile-image-actions">
            <label htmlFor="profile-image-upload" className="btn-primary">
              {uploading ? 'Uploading...' : 'Upload Image'}
            </label>
            <input
              id="profile-image-upload"
              type="file"
              accept="image/jpeg,image/jpg,image/png"
              onChange={handleFileChange}
              disabled={uploading}
              style={{ display: 'none' }}
            />
            {user?.profileImage?.url && (
              <button
                onClick={handleDeleteImage}
                className="btn-delete"
                disabled={uploading}
              >
                Delete Image
              </button>
            )}
          </div>
        </div>

        {/* Profile Information */}
        <div className="profile-info-section">
          {!editing ? (
            <>
              <div className="profile-info">
                <div className="info-item">
                  <label>Email</label>
                  <p>{user?.email}</p>
                </div>
                <div className="info-item">
                  <label>Username</label>
                  <p>{user?.username}</p>
                </div>
                <div className="info-item">
                  <label>First Name</label>
                  <p>{user?.firstName || 'Not set'}</p>
                </div>
                <div className="info-item">
                  <label>Last Name</label>
                  <p>{user?.lastName || 'Not set'}</p>
                </div>
                <div className="info-item">
                  <label>Member Since</label>
                  <p>{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}</p>
                </div>
              </div>
              <button onClick={() => setEditing(true)} className="btn-primary">
                Edit Profile
              </button>
            </>
          ) : (
            <form onSubmit={handleSubmit} className="profile-form">
              <div className="form-group">
                <label htmlFor="username">Username</label>
                <input
                  type="text"
                  id="username"
                  name="username"
                  value={formData.username}
                  onChange={handleInputChange}
                  required
                  minLength={3}
                  maxLength={50}
                />
              </div>
              <div className="form-group">
                <label htmlFor="firstName">First Name</label>
                <input
                  type="text"
                  id="firstName"
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleInputChange}
                  maxLength={50}
                />
              </div>
              <div className="form-group">
                <label htmlFor="lastName">Last Name</label>
                <input
                  type="text"
                  id="lastName"
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleInputChange}
                  maxLength={50}
                />
              </div>
              <div className="form-actions">
                <button type="submit" className="btn-primary">
                  Save Changes
                </button>
                <button type="button" onClick={handleCancel} className="btn-secondary">
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

