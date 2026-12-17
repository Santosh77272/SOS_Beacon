import api from './api'

export const contactService = {
  async list() {
    const { data } = await api.get('/contacts')
    return data
  },

  async create(payload) {
    const { data } = await api.post('/contacts', payload)
    return data
  },

  async update(id, payload) {
    const { data } = await api.put(`/contacts/${id}`, payload)
    return data
  },

  async remove(id) {
    const { data } = await api.delete(`/contacts/${id}`)
    return data
  },
}
