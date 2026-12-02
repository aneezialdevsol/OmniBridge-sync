import { apiRequest } from './api.js';

export const requirementService = {
  async getMeetingIntelligence(meetingId) {
    return apiRequest(`/api/meetings/${encodeURIComponent(meetingId)}/requirements`);
  },

  async analyzeMeetingTranscript(meetingId) {
    return apiRequest(`/api/meetings/${encodeURIComponent(meetingId)}/analyze`, {
      method: 'POST',
    });
  },

  async updateRequirement(requirementId, updates) {
    const data = await apiRequest(`/api/requirements/${encodeURIComponent(requirementId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return data.requirement;
  },

  async askQuestion(questionId) {
    const data = await apiRequest(`/api/questions/${encodeURIComponent(questionId)}/ask`, {
      method: 'POST',
    });
    return data.question;
  },

  async answerQuestion(questionId, answerText) {
    return apiRequest(`/api/questions/${encodeURIComponent(questionId)}/answer`, {
      method: 'POST',
      body: JSON.stringify({ answerText }),
    });
  },
};
