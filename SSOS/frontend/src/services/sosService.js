import api from './api'

export const sosService = {
  async sendAlert(payload) {
    const { data } = await api.post('/sos/send', payload)
    return data
  },

  async history(params = {}) {
    const { data } = await api.get('/sos/history', { params })
    return data
  },

  async getAlert(id) {
    const { data } = await api.get(`/sos/${id}`)
    return data
  },

  async cancel(id) {
    const { data } = await api.post(`/sos/${id}/cancel`)
    return data
  },

  async updateLocation(payload) {
    const { data } = await api.post('/sos/location-update', payload)
    return data
  },

  async setLiveSharing(payload) {
    const { data } = await api.post('/sos/live-sharing', payload)
    return data
  },

  // Owner-only: the public tracking-share URL minted with this alert.
  async getLiveLink(alertId) {
    const { data } = await api.get(`/sos/${alertId}/live-link`)
    return data
  },

  // Public share view used by trusted contacts — authenticated with the
  // unguessable `token` query param, no user session.
  async getLiveLocation(alertId, token) {
    const { data } = await api.get(`/sos/${alertId}/live-location`, { params: { token } })
    return data
  },
}
