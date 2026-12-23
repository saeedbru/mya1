import { apiClient } from '@/utils/api';
import { getProjectDisplayName } from '../utils/projectName';

const BASE = '/api/v1/projects';

const normalizeProject = (project: any) => {
  if (!project || typeof project !== 'object') return project;

  const normalized = { ...project };
  const displayName = getProjectDisplayName(project);

  if (!normalized.projectname && displayName) {
    normalized.projectname = displayName;
  }

  const coverImageValue = normalized.cover_image_url || normalized.coverimage || null;
  if (coverImageValue) {
    try {
      const relative = new URL(String(coverImageValue)).pathname;
      normalized.coverimage = relative;
      normalized.cover_image_url = relative;
    } catch {
      normalized.coverimage = coverImageValue;
      normalized.cover_image_url = coverImageValue;
    }
  }

  if (!normalized.name && displayName) {
    normalized.name = displayName;
  }

  if (typeof normalized.description === 'string') {
    try {
      normalized.description = JSON.parse(normalized.description);
    } catch {
      normalized.description = { Objectives: normalized.description };
    }
  }

  if (typeof normalized.documents === 'string') {
    try {
      normalized.documents = JSON.parse(normalized.documents);
    } catch {
      normalized.documents = [];
    }
  }

  if (typeof normalized.team === 'string') {
    try {
      normalized.team = JSON.parse(normalized.team);
    } catch {
      normalized.team = [];
    }
  }

  if (!Array.isArray(normalized.team)) {
    normalized.team = [];
  }

  if (!Array.isArray(normalized.documents)) {
    normalized.documents = [];
  }

  if (typeof normalized.image_album === 'string') {
    try {
      normalized.image_album = JSON.parse(normalized.image_album);
    } catch {
      normalized.image_album = [];
    }
  }

  normalized.imageAlbum = normalized.image_album;

  if (!normalized.location && (normalized.location_lat !== undefined || normalized.location_lng !== undefined)) {
    const lat = normalized.location_lat;
    const lng = normalized.location_lng;
    normalized.location = {
      lat: typeof lat === 'number' ? lat : lat !== undefined && lat !== null ? Number(lat) : null,
      lng: typeof lng === 'number' ? lng : lng !== undefined && lng !== null ? Number(lng) : null,
    };
  }

  if (!normalized.address && normalized.location_address !== undefined) {
    normalized.address = normalized.location_address ?? '';
  }

  if (!normalized.projectDomain && normalized.project_domain) {
    normalized.projectDomain = normalized.project_domain;
  }

  if (typeof normalized.comments_count === 'number') {
    normalized.comments = normalized.comments_count;
  }

  if (normalized.acl && typeof normalized.acl === 'string') {
    try {
      normalized.acl = JSON.parse(normalized.acl);
    } catch {
      normalized.acl = { view: [], edit: [], delete: [] };
    }
  }

  if (normalized.acl && typeof normalized.acl === 'object') {
    normalized.acl = {
      view: Array.isArray(normalized.acl.view) ? normalized.acl.view : [],
      edit: Array.isArray(normalized.acl.edit) ? normalized.acl.edit : [],
      delete: Array.isArray(normalized.acl.delete) ? normalized.acl.delete : [],
    };
  }

  if (!normalized.schedule || typeof normalized.schedule !== 'object') {
    normalized.schedule = { milestones: [] };
  }

  if (!Array.isArray(normalized.schedule.milestones)) {
    normalized.schedule.milestones = [];
  }

  normalized.schedule.milestones = (normalized.schedule.milestones || [])
    .filter((m: any) => m && typeof m === 'object')
    .map((m: any, index: number) => ({
      ...m,
      id: m.id || `milestone-${index}`,
    }));

  if (normalized.metadata && typeof normalized.metadata === 'object' && normalized.metadata.schedule) {
    let metadataSchedule = normalized.metadata.schedule;
    if (typeof metadataSchedule === 'string') {
      try { metadataSchedule = JSON.parse(metadataSchedule); } catch { metadataSchedule = {}; }
    }
    const columnSchedule = normalized.schedule && typeof normalized.schedule === 'object' ? normalized.schedule : {};

    if ((!Array.isArray(columnSchedule.milestones) || columnSchedule.milestones.length === 0) &&
        Array.isArray(metadataSchedule.milestones) && metadataSchedule.milestones.length > 0) {
      normalized.schedule = { ...columnSchedule, milestones: metadataSchedule.milestones };
    }

    const metadataMap = metadataSchedule.activityMilestoneMap;
    if (metadataMap && typeof metadataMap === 'object' && Object.keys(metadataMap).length > 0) {
      normalized.schedule = {
        ...(normalized.schedule || {}),
        activityMilestoneMap: {
          ...(metadataMap || {}),
          ...(normalized.schedule?.activityMilestoneMap || {}),
        },
      };
    }
  }

  return normalized;
};

class ProjectService {
  async getProjects(filters?: any): Promise<any> {
    const response = await apiClient.get(BASE, { params: filters });
    const payload = response.data;

    if (payload && Array.isArray(payload.data)) {
      return { ...payload, data: payload.data.map(normalizeProject) };
    }

    if (Array.isArray(payload)) {
      return payload.map(normalizeProject);
    }

    return payload;
  }

  async getEditableProjects(filters?: any): Promise<any> {
    const mergedFilters = { ...filters, editableOnly: true };
    return this.getProjects(mergedFilters);
  }

  async getProject(projectId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${projectId}`);
    return normalizeProject(response.data);
  }

  async createProject(data: any): Promise<any> {
    if (data?.coverImage instanceof File) {
      const formData = this.toFormData(data);
      const response = await apiClient.post(BASE, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    }
    const response = await apiClient.post(BASE, this.toJsonBody(data));
    return normalizeProject(response.data);
  }

  async updateProject(projectId: string, data: any): Promise<any> {
    if (data?.coverImage instanceof File) {
      const formData = this.toFormData(data);
      const response = await apiClient.put(`${BASE}/${projectId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return normalizeProject(response.data?.project || response.data);
    }
    const response = await apiClient.put(`${BASE}/${projectId}`, this.toJsonBody(data));
    return normalizeProject(response.data?.project || response.data);
  }

  async deleteProject(projectId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${projectId}`);
  }

  async removeCoverImage(projectId: string): Promise<any> {
    const response = await apiClient.delete(`${BASE}/${projectId}/cover`);
    return response.data;
  }

  async updateVisibility(projectId: string, visibility: string): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${projectId}/visibility`, { visibility });
    return response.data;
  }

  async updateStatus(projectId: string, status: string): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${projectId}/status`, { status });
    return response.data;
  }

  async addTeamMember(projectId: string, teamMember: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/team`, teamMember);
    return response.data;
  }

  async updateTeamMemberMasking(projectId: string, memberId: string, masking: string): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${projectId}/team/${encodeURIComponent(memberId)}/masking`, { masking });
    return response.data;
  }

  async updateTeamMemberRole(projectId: string, memberId: string, role: string, displayRole?: string): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${projectId}/team/${encodeURIComponent(memberId)}`, { role, displayRole });
    return response.data?.data || response.data;
  }

  async updateTeamMember(projectId: string, memberId: string, data: { role?: string; displayRole?: string; roleStartDate?: string | null; roleEndDate?: string | null; description?: string | null }): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${projectId}/team/${encodeURIComponent(memberId)}`, data);
    return response.data?.data || response.data;
  }

  async inviteMember(projectId: string, email: string, role: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/invite`, { email, role });
    return response.data;
  }

  async acceptInvite(inviteToken: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/accept-invite/${inviteToken}`);
    return response.data;
  }

  async getSettings(projectId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${projectId}/settings`);
    return response.data;
  }

  async updateSettings(projectId: string, data: any): Promise<any> {
    const response = await apiClient.put(`${BASE}/${projectId}/settings`, data);
    return response.data;
  }

  async getStats(filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/stats`, { params: filters });
    return response.data;
  }

  async searchProjects(query: string, filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/search`, {
      params: { q: query, ...filters },
    });
    return response.data;
  }

  async duplicateProject(projectId: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/duplicate`);
    return response.data;
  }

  async archiveProject(projectId: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/archive`);
    return response.data;
  }

  async unarchiveProject(projectId: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/unarchive`);
    return response.data;
  }

  async leaveProject(projectId: string): Promise<void> {
    await apiClient.post(`${BASE}/${projectId}/leave`);
  }

  async addAlbumImage(projectId: string, imageUrl: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/album`, { url: imageUrl });
    return response.data;
  }

  async removeAlbumImage(projectId: string, imageUrl: string): Promise<any> {
    const response = await apiClient.delete(`${BASE}/${projectId}/album/${encodeURIComponent(imageUrl)}`, { data: { imageUrl } });
    return response.data;
  }

  async getActivities(projectId: string, filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/${projectId}/activities`, {
      params: filters,
    });
    return response.data;
  }

  async updateActivityMilestoneMap(projectId: string, activityMilestoneMap: Record<string, number>): Promise<any> {
    const response = await apiClient.put(`${BASE}/${projectId}`, {
      schedule: { activityMilestoneMap }
    });
    return response.data;
  }

  async getResources(projectId: string, filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/${projectId}/resources`, {
      params: filters,
    });
    return response.data;
  }

  async addDocument(projectId: string, document: FormData): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/documents`, document, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async removeDocument(projectId: string, docId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${projectId}/documents/${docId}`);
  }

  async updateSchedule(projectId: string, schedule: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/schedule`, schedule);
    return response.data;
  }

  async addMilestone(projectId: string, milestone: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/schedule/milestones`, milestone);
    return response.data;
  }

  async updateMilestone(projectId: string, milestoneId: string, data: any): Promise<any> {
    const response = await apiClient.put(`${BASE}/${projectId}/schedule/milestones/${milestoneId}`, data);
    return response.data;
  }

  async deleteMilestone(projectId: string, milestoneId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${projectId}/schedule/milestones/${milestoneId}`);
  }

  async addTask(projectId: string, task: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/schedule/tasks`, task);
    return response.data;
  }

  async updateTask(projectId: string, taskId: string, data: any): Promise<any> {
    const response = await apiClient.put(`${BASE}/${projectId}/schedule/tasks/${taskId}`, data);
    return response.data;
  }

  async deleteTask(projectId: string, taskId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${projectId}/schedule/tasks/${taskId}`);
  }

  async getTaskConversation(projectId: string, taskId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${projectId}/schedule/tasks/${taskId}/conversation`);
    return response.data;
  }

  async updateACL(projectId: string, acl: any): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${projectId}/acl`, acl);
    return response.data;
  }

  async likeProject(projectId: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/like`);
    return response.data;
  }

  async commentProject(projectId: string, comment: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/comments`, comment);
    return response.data;
  }

  async shareProject(projectId: string, users: string[]): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/share`, { userIds: users });
    return response.data;
  }

  private toJsonBody(data: any) {
    if (!data) return {};
    const body = (() => {
      const visibilityMap: Record<string, string> = {
        'private': 'private',
        'public': 'public',
        'organization': 'hidden',
        'team': 'hidden',
        'personal': 'private',
      };

      const legacyTitle = data.projectname || data.name;
      const {
        _coverImage,
        _type,
        _category,
        _priority,
        _progress,
        _members,
        _tags,
        _name,
        _projectname,
        projectDomain,
        project_domain,
        coverimage,
        structured_address,
        acl,
        assignment,
        schedule,
        team,
        image_album,
        imageAlbum,
        documents,
        ...rest
      } = data;

      const result: Record<string, unknown> = {
        ...rest,
        ...(legacyTitle || data.projectname ? { projectname: legacyTitle || data.projectname } : {}),
        ...(coverimage ? { coverimage } : {}),
        ...('projectDomain' in data || 'project_domain' in data ? { project_domain: projectDomain || project_domain } : {}),
        ...(structured_address ? { structured_address } : {}),
        ...(acl ? { acl } : {}),
        ...(assignment ? { assignment } : {}),
        ...(schedule ? { schedule } : {}),
        ...(team ? { team } : {}),
        ...('image_album' in data || 'imageAlbum' in data ? { image_album: image_album || imageAlbum } : {}),
        ...('documents' in data ? { documents } : {}),
        ...(rest.visibility || data.visibility ? { visibility: visibilityMap[rest.visibility || data.visibility] } : {}),
      };

      if (data.location?.lat !== undefined || data.location_lat !== undefined) {
        const lat = data.location_lat ?? data.location?.lat;
        result.location_lat = lat === '' ? null : lat;
      }
      if (data.location?.lng !== undefined || data.location_lng !== undefined) {
        const lng = data.location_lng ?? data.location?.lng;
        result.location_lng = lng === '' ? null : lng;
      }
      if (data.address !== undefined || data.location_address !== undefined) {
        const addr = data.location_address ?? data.address;
        result.location_address = addr === '' ? null : addr;
      }

      if (result.projectname === undefined || result.projectname === null) delete result.projectname;
      if (data.description === undefined || data.description === null) delete result.description;

      return result;
    })();

    return body;
  }

  private toFormData(data: any): FormData {
    const formData = new FormData();
    Object.entries(data || {}).forEach(([key, value]) => {
      if (value === undefined || value === null) return;
      if (Array.isArray(value)) {
        value.forEach((item) => formData.append(key, String(item)));
      } else if (value instanceof File) {
        formData.append(key, value);
      } else {
        formData.append(key, String(value));
      }
    });
    return formData;
  }

  async transferOwnership(projectId: string, newOwnerUserId: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${projectId}/transfer-ownership`, { newOwnerUserId });
    return response.data;
  }
}

export default new ProjectService();
