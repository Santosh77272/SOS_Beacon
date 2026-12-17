import api from './api'

export const adminService = {
  async dashboard() {
    const { data } = await api.get('/admin/dashboard')
    return data
  },

  async alerts(params = {}) {
    const { data } = await api.get('/admin/alerts', { params })
    return data
  },

  async alert(id) {
    const { data } = await api.get(`/admin/alerts/${id}`)
    return data
  },

  async users(params = {}) {
    const { data } = await api.get('/admin/users', { params })
    return data
  },
}
