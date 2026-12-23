import { apiClient } from '@/utils/api';

const BASE = '/api/v1/activities';

const normalizeActivity = (activity: any) => {
  if (!activity || typeof activity !== 'object') return activity;
  const normalized = { ...activity };
  if (typeof normalized.comments_count === 'number') {
    normalized.comments = normalized.comments_count;
  }
  return normalized;
};

class ActivityService {
  async getActivities(filters?: any): Promise<any> {
    const response = await apiClient.get(BASE, { params: filters });
    return response.data;
  }

  async getActivity(activityId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${activityId}`);
    return normalizeActivity(response.data);
  }

  async createActivity(data: any): Promise<any> {
    if (this.hasFiles(data)) {
      const response = await apiClient.post(BASE, this.toFormData(data), {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    }
    const response = await apiClient.post(BASE, this.toJsonBody(data));
    return response.data;
  }

  async updateActivity(activityId: string, data: any): Promise<any> {
    if (this.hasFiles(data)) {
      const response = await apiClient.put(`${BASE}/${activityId}`, this.toFormData(data), {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    }
    const response = await apiClient.put(`${BASE}/${activityId}`, this.toJsonBody(data));
    return response.data;
  }

  async deleteActivity(activityId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${activityId}`);
  }

  async updateACL(activityId: string, acl: any): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${activityId}/acl`, acl);
    return response.data;
  }

  async getACL(activityId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${activityId}/acl`);
    return response.data;
  }

  async updateVisibility(activityId: string, visibility: string): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${activityId}/visibility`, { visibility });
    return response.data;
  }

  async updateStatus(activityId: string, status: string): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${activityId}/status`, { status });
    return response.data;
  }

  async getAssignees(activityId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${activityId}/assignees`);
    return response.data;
  }

  async addAssignee(activityId: string, data: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${activityId}/assignees`, data);
    return response.data;
  }

  async updateAssignee(activityId: string, assigneeId: string, data: any): Promise<any> {
    const response = await apiClient.put(`${BASE}/${activityId}/assignees/${assigneeId}`, data);
    return response.data;
  }

  async removeAssignee(activityId: string, assigneeId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${activityId}/assignees/${assigneeId}`);
  }

  async addAssignment(activityId: string, assignmentData: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${activityId}/assignments`, assignmentData);
    return response.data;
  }

  async updateAssignment(activityId: string, data: any): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${activityId}/assignment`, data);
    return response.data;
  }

  async updateAssignmentMasking(activityId: string, data: { assignmentId: string; masking: string; userId?: string }): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${activityId}/assignments/masking`, data);
    return response.data;
  }

  async getAttachments(activityId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${activityId}/attachments`);
    return response.data;
  }

  async addAttachment(activityId: string, file: File): Promise<any> {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post(`${BASE}/${activityId}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async removeAttachment(activityId: string, attachmentId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${activityId}/attachments/${attachmentId}`);
  }

  async getStats(filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/stats`, { params: filters });
    return response.data;
  }

  async searchActivities(query: string, filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/search`, {
      params: { q: query, ...filters },
    });
    return response.data;
  }

  async duplicateActivity(activityId: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${activityId}/duplicate`);
    return response.data;
  }

  async getComments(activityId: string, filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/${activityId}/comments`, {
      params: filters,
    });
    return response.data;
  }

  async addComment(activityId: string, data: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${activityId}/comment`, data);
    return response.data;
  }

  async getDocuments(activityId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${activityId}/documents`);
    return response.data;
  }

  async addDocument(activityId: string, document: FormData): Promise<any> {
    const response = await apiClient.post(`${BASE}/${activityId}/documents`, document, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async removeDocument(activityId: string, docId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${activityId}/documents/${docId}`);
  }

  async addAlbumImage(activityId: string, imageUrl: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${activityId}/album`, { url: imageUrl });
    return response.data;
  }

  async removeAlbumImage(activityId: string, imageUrl: string): Promise<any> {
    const response = await apiClient.delete(`${BASE}/${activityId}/album/${encodeURIComponent(imageUrl)}`, { data: { imageUrl } });
    return response.data;
  }

  async promoteToCover(activityId: string, imageUrl: string): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${activityId}/album/${encodeURIComponent(imageUrl)}/cover`, { imageUrl });
    return response.data;
  }

  async uploadCover(activityId: string, file: File): Promise<any> {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post(`${BASE}/${activityId}/cover`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async removeCoverImage(activityId: string): Promise<any> {
    const response = await apiClient.delete(`${BASE}/${activityId}/cover`);
    return response.data;
  }

  async updateSchedule(activityId: string, schedule: any): Promise<any> {
    const response = await apiClient.put(`${BASE}/${activityId}/schedule`, schedule);
    return response.data;
  }

  async addMilestone(activityId: string, milestone: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${activityId}/schedule/milestones`, milestone);
    return response.data;
  }

  async updateMilestone(activityId: string, milestoneId: string, data: any): Promise<any> {
    const response = await apiClient.put(`${BASE}/${activityId}/schedule/milestones/${milestoneId}`, data);
    return response.data;
  }

  async deleteMilestone(activityId: string, milestoneId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${activityId}/schedule/milestones/${milestoneId}`);
  }

  async addTask(activityId: string, task: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${activityId}/schedule/tasks`, task);
    return response.data;
  }

  async updateTask(activityId: string, taskId: string, data: any): Promise<any> {
    const response = await apiClient.put(`${BASE}/${activityId}/schedule/tasks/${taskId}`, data);
    return response.data;
  }

  async deleteTask(activityId: string, taskId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${activityId}/schedule/tasks/${taskId}`);
  }

  async getTaskConversation(activityId: string, taskId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${activityId}/schedule/tasks/${taskId}/conversation`);
    return response.data;
  }

  async logTime(activityId: string, data: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${activityId}/time-log`, data);
    return response.data;
  }

  async getTimeLogs(activityId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${activityId}/time-logs`);
    return response.data;
  }

  async likeActivity(activityId: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${activityId}/like`);
    return response.data;
  }

  async unlikeActivity(activityId: string): Promise<any> {
    const response = await apiClient.delete(`${BASE}/${activityId}/like`);
    return response.data;
  }

  async commentActivity(activityId: string, comment: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${activityId}/comment`, comment);
    return response.data;
  }

  async shareActivity(activityId: string, users: string[]): Promise<any> {
    const response = await apiClient.post(`${BASE}/${activityId}/share`, { userIds: users });
    return response.data;
  }

  private hasFiles(data: any): boolean {
    if (!data) return false;
    return Object.values(data).some(
      (v) => v instanceof File || (Array.isArray(v) && v.some((i) => i instanceof File))
    );
  }

  private toJsonBody(data: any) {
    if (!data) return {};

    const legacyTitle = data.title;
    const {
      startDate,
      endDate,
      time,
      location,
      coordinator,
      category,
      assignment,
      schedule,
      image_album,
      documents,
      ...rest
    } = data;

    const body: Record<string, unknown> = {
      ...Object.fromEntries(
        Object.entries(rest).filter(([_, v]) => v !== '' && v !== undefined && v !== null)
      ),
      title: legacyTitle,
      ...(startDate ? { start_date: startDate } : {}),
      ...(endDate ? { end_date: endDate } : {}),
      ...(time ? { time } : {}),
      ...(location ? { location } : {}),
      ...(coordinator ? { coordinator } : {}),
      ...(category ? { category } : {}),
      ...(assignment ? { assignment } : {}),
      ...(schedule ? { schedule } : {}),
      ...(image_album ? { image_album } : {}),
      ...(documents ? { documents } : {}),
    };

    if (data.location_lat !== undefined || data.location?.lat !== undefined) {
      const lat = data.location_lat ?? data.location?.lat;
      body.location_lat = lat === '' ? null : lat;
    }
    if (data.location_lng !== undefined || data.location?.lng !== undefined) {
      const lng = data.location_lng ?? data.location?.lng;
      body.location_lng = lng === '' ? null : lng;
    }
    if (data.location_address !== undefined || data.address !== undefined) {
      const addr = data.location_address ?? data.address;
      body.location_address = addr === '' ? null : addr;
    }

    return body;
  }

  private toFormData(data: any): FormData {
    const formData = new FormData();
    Object.entries(data || {}).forEach(([key, value]) => {
      if (value === undefined || value === null) return;
      if (Array.isArray(value)) {
        value.forEach((item) => {
          if (item instanceof File) formData.append(key, item);
          else formData.append(key, String(item));
        });
      } else if (value instanceof File) {
        formData.append(key, value);
      } else {
        formData.append(key, String(value));
      }
    });
    return formData;
  }

  async transferCoordinator(activityId: string, newCoordinatorId: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${activityId}/transfer-coordinator`, { newCoordinatorId });
    return response.data;
  }
}

export default new ActivityService();
