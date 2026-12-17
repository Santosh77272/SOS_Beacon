import api from './api'

export const profileService = {
  async get() {
    const { data } = await api.get('/users/profile')
    return data
  },

  async update(payload) {
    const { data } = await api.put('/users/profile', payload)
    return data
  },
}

export const dataService = {
  async locations(params = {}) {
    const { data } = await api.get('/locations/history', { params })
    return data
  },

  async notifications(params = {}) {
    const { data } = await api.get('/notifications', { params })
    return data
  },
}
