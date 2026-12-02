import { apiRequest } from './api.js';

export const meetingService = {
  async getProjects() {
    const data = await apiRequest('/api/projects');
    return data.projects;
  },

  async createProject(payload) {
    const data = await apiRequest('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.project;
  },

  async getProjectDetail(projectId) {
    return apiRequest(`/api/projects/${encodeURIComponent(projectId)}`);
  },

  async getClients() {
    const data = await apiRequest('/api/clients');
    return data.clients;
  },

  async getMeetings() {
    const data = await apiRequest('/api/meetings');
    return data.meetings;
  },

  async createMeeting(payload) {
    const data = await apiRequest('/api/meetings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.meeting;
  },

  async resolveInvitation(codeOrToken) {
    const data = await apiRequest('/api/meetings/resolve', {
      method: 'POST',
      body: JSON.stringify({ codeOrToken }),
    });
    return data.meeting;
  },

  async getMeeting(meetingId) {
    const data = await apiRequest(`/api/meetings/${encodeURIComponent(meetingId)}`);
    return data.meeting;
  },

  async startMeeting(meetingId) {
    const data = await apiRequest(`/api/meetings/${encodeURIComponent(meetingId)}/start`, {
      method: 'POST',
    });
    return data.meeting;
  },

  async endMeeting(meetingId) {
    return apiRequest(`/api/meetings/${encodeURIComponent(meetingId)}/end`, {
      method: 'POST',
    });
  },

  async getTranscript(meetingId) {
    const data = await apiRequest(`/api/meetings/${encodeURIComponent(meetingId)}/transcript`);
    return data.segments;
  },

  async transcribeAudioChunk(meetingId, { base64Audio, mimeType }) {
    return apiRequest(`/api/meetings/${encodeURIComponent(meetingId)}/transcribe-audio`, {
      method: 'POST',
      body: JSON.stringify({ base64Audio, mimeType }),
    });
  },

  async addTranscriptSegment(meetingId, transcriptText, status = 'finalized') {
    const data = await apiRequest(
      `/api/meetings/${encodeURIComponent(meetingId)}/transcript-segment`,
      {
        method: 'POST',
        body: JSON.stringify({ transcriptText, status }),
      },
    );
    return data.segment;
  },

  async saveRecording(meetingId, { base64Data, mimeType, durationSeconds }) {
    const data = await apiRequest(
      `/api/meetings/${encodeURIComponent(meetingId)}/recordings`,
      {
        method: 'POST',
        body: JSON.stringify({ base64Data, mimeType, durationSeconds }),
      },
    );
    return data.recording;
  },

  async getSummaryBundle(meetingId) {
    return apiRequest(`/api/meetings/${encodeURIComponent(meetingId)}/summary`);
  },

  async generateSummary(meetingId) {
    const data = await apiRequest(
      `/api/meetings/${encodeURIComponent(meetingId)}/summary/generate`,
      { method: 'POST' },
    );
    return data.summary;
  },

  async updateSummary(meetingId, payload) {
    const data = await apiRequest(`/api/meetings/${encodeURIComponent(meetingId)}/summary`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return data.summary;
  },

  async getChatMessages(meetingId) {
    const data = await apiRequest(`/api/meetings/${encodeURIComponent(meetingId)}/chat`);
    return data.messages;
  },

  async sendChatMessage(meetingId, payload) {
    const data = await apiRequest(`/api/meetings/${encodeURIComponent(meetingId)}/chat`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.message;
  },
};
