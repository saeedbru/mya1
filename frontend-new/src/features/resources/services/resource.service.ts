import { apiClient } from '@/utils/api';

const BASE = '/resources';

const normalizeResource = (resource: any) => {
  if (!resource || typeof resource !== 'object') return resource;
  const normalized = { ...resource };
  if (typeof normalized.commentsCount === 'number') {
    normalized.comments = normalized.commentsCount;
  }
  return normalized;
};

class ResourceService {
  async getResources(filters?: any): Promise<any> {
    const response = await apiClient.get(BASE, { params: filters });
    return response.data;
  }

  async getResource(resourceId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${resourceId}`);
    return normalizeResource(response.data);
  }

  async getByActivityId(activityId: string, isDeliverable?: boolean): Promise<any> {
    const params: any = {};
    if (isDeliverable !== undefined) {
      params.isDeliverable = isDeliverable;
    }
    const response = await apiClient.get(`/api/v1/activities/${activityId}/resources`, { params });
    return response.data;
  }

  async createResource(data: any): Promise<any> {
    try {
      if (data?.file instanceof File) {
        const formData = this.toFormData(data);
        const response = await apiClient.post(`${BASE}/create-temp`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        return response.data;
      }
      const response = await apiClient.post(`${BASE}/create-temp`, this.toJsonBody(data));
      return response.data;
    } catch (error: any) {
      console.error('Resource service error:', error);
      throw error;
    }
  }

  async updateResource(resourceId: string, data: any): Promise<any> {
    if (data?.file instanceof File) {
      const formData = this.toFormData(data);
      const response = await apiClient.put(`/api/v1/resources/${resourceId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    }
    const response = await apiClient.put(`/api/v1/resources/${resourceId}`, this.toJsonBody(data));
    return response.data;
  }

  async updateACL(resourceId: string, acl: any): Promise<any> {
    const response = await apiClient.patch(`/api/v1/resources/${resourceId}/acl`, acl);
    return response.data;
  }

  async linkResourceToProjectActivity(resourceId: string, projectId?: string, activityId?: string, isDeliverable?: boolean): Promise<any> {
    const payload: any = {};
    if (projectId !== undefined) payload.project_id = projectId;
    if (activityId !== undefined) payload.activity_id = activityId;
    if (isDeliverable !== undefined) {
      payload.metadata = { isDeliverable };
    }
    return this.updateResource(resourceId, payload);
  }

  async deleteResource(resourceId: string): Promise<void> {
    await apiClient.delete(`/api/v1/resources/${resourceId}`);
  }

  async updateVisibility(resourceId: string, visibility: string): Promise<any> {
    const response = await apiClient.patch(`/api/v1/resources/${resourceId}/visibility`, { visibility });
    return response.data;
  }

  async updateStatus(resourceId: string, status: string): Promise<any> {
    const url = `/api/v1/resources/${resourceId}/status`;
    console.log('Resource updateStatus request:', { url, status });
    const response = await apiClient.patch(url, { status });
    console.log('Resource updateStatus response:', response.data);
    return response.data;
  }

  async downloadResource(resourceId: string): Promise<Blob> {
    const response = await apiClient.get(`${BASE}/${resourceId}/download`, {
      responseType: 'blob',
    });
    return response.data;
  }

  async trackView(resourceId: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${resourceId}/view`);
    return response.data;
  }

  async viewResource(resourceId: string): Promise<any> {
    return this.trackView(resourceId);
  }

  async shareResource(resourceId: string, data: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${resourceId}/share`, data);
    return response.data;
  }

  async unshareResource(resourceId: string, userId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${resourceId}/share/${userId}`);
  }

  async getSharedResources(filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/shared`, { params: filters });
    return response.data;
  }

  async getStats(filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/stats`, { params: filters });
    return response.data;
  }

  async searchResources(query: string, filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/search`, {
      params: { q: query, ...filters },
    });
    return response.data;
  }

  async duplicateResource(resourceId: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${resourceId}/duplicate`);
    return response.data;
  }

  async getVersions(resourceId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${resourceId}/versions`);
    return response.data;
  }

  async restoreVersion(resourceId: string, version: string | number): Promise<any> {
    const response = await apiClient.post(`${BASE}/${resourceId}/versions/${version}/restore`);
    return response.data;
  }

  async getComments(resourceId: string, filters?: any): Promise<any> {
    const response = await apiClient.get(`${BASE}/${resourceId}/comments`, {
      params: filters,
    });
    return response.data;
  }

  async addComment(resourceId: string, data: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${resourceId}/comment`, data);
    return response.data;
  }

  async updatePermissions(resourceId: string, data: any): Promise<any> {
    const response = await apiClient.put(`${BASE}/${resourceId}/permissions`, data);
    return response.data;
  }

  async getDocuments(resourceId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${resourceId}/documents`);
    return response.data;
  }

  async addDocument(resourceId: string, document: FormData): Promise<any> {
    const response = await apiClient.post(`${BASE}/${resourceId}/documents`, document, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async removeDocument(resourceId: string, docId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${resourceId}/documents/${docId}`);
  }

  async getImages(resourceId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${resourceId}/images`);
    return response.data;
  }

  async addImage(resourceId: string, image: FormData): Promise<any> {
    const response = await apiClient.post(`${BASE}/${resourceId}/images`, image, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async removeImage(resourceId: string, imageId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${resourceId}/images/${imageId}`);
  }

  async addAlbumImage(resourceId: string, imageUrl: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${resourceId}/album`, { url: imageUrl });
    return response.data;
  }

  async removeAlbumImage(resourceId: string, imageUrl: string): Promise<any> {
    const response = await apiClient.delete(`${BASE}/${resourceId}/album/${encodeURIComponent(imageUrl)}`, { data: { imageUrl } });
    return response.data;
  }

  async getUsers(resourceId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${resourceId}/users`);
    return response.data;
  }

  async addUser(resourceId: string, userId: string, role: string, userEmail?: string, userName?: string, category?: string, displayRole?: string): Promise<any> {
    const response = await apiClient.post(`${BASE}/${resourceId}/users`, { 
      userId, 
      role, 
      userEmail, 
      userName,
      category,
      displayRole
    });
    return response.data;
  }

  async removeUser(resourceId: string, userId: string): Promise<void> {
    await apiClient.delete(`${BASE}/${resourceId}/users/${userId}`);
  }

  async updateAssignmentMasking(resourceId: string, targetUserId: string, masking: string, role?: string): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${resourceId}/assignments/masking`, {
      targetUserId,
      masking,
      role
    });
    return response.data;
  }

  async updateTeamMember(resourceId: string, userId: string, data: { role?: string; name?: string; email?: string }): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${resourceId}/team/${encodeURIComponent(userId)}`, data);
    return response.data;
  }

  async updateTeamMemberMasking(resourceId: string, userId: string, masking: string): Promise<any> {
    const response = await apiClient.patch(`${BASE}/${resourceId}/team/${encodeURIComponent(userId)}/masking`, { masking });
    return response.data;
  }

  async uploadImages(resourceId: string, files: Array<{ file: File; originalName: string; mimeType: string }>): Promise<any> {
    // Convert files to base64 for JSON transmission
    const processedFiles = await Promise.all(files.map(async (fileData) => {
      const base64 = await this.fileToBase64(fileData.file);
      return {
        file: base64,
        originalName: fileData.originalName,
        mimeType: fileData.mimeType
      };
    }));

    const response = await apiClient.post(`${BASE}/${resourceId}/images/upload`, { files: processedFiles });
    return response.data;
  }

  async updateCoverImage(resourceId: string, file: File, originalName: string, mimeType: string): Promise<any> {
    const base64 = await this.fileToBase64(file);
    const response = await apiClient.post(`/api/v1/resources/${resourceId}/cover`, {
      file: base64,
      originalName,
      mimeType
    });
    return response.data;
  }

  private async fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const result = reader.result as string;
        // Remove the data URL prefix (e.g., "data:image/png;base64,")
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = (error) => reject(error);
    });
  }

  async removeCoverImage(resourceId: string): Promise<any> {
    const response = await apiClient.delete(`/api/v1/resources/${resourceId}/cover`);
    return response.data;
  }

  async getTeams(resourceId: string): Promise<any> {
    const response = await apiClient.get(`${BASE}/${resourceId}/teams`);
    return response.data;
  }

  async likeResource(resourceId: string): Promise<any> {
    const response = await apiClient.post(`/api/v1/resources/${resourceId}/like`);
    return response.data;
  }

  async unlikeResource(resourceId: string): Promise<any> {
    const response = await apiClient.delete(`/api/v1/resources/${resourceId}/like`);
    return response.data;
  }

  async commentResource(resourceId: string, comment: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/${resourceId}/comment`, comment);
    return response.data;
  }

  private toJsonBody(data: any) {
    if (!data) return {};

    const legacyTitle = data.resourcename || data.name || data.title;
    const {
      file: _file,
      servicename,
      provider,
      users,
      assignments,
      images,
      image_album,
      documents,
      ...rest
    } = data;

    const body: Record<string, unknown> = {
      ...rest,
      title: legacyTitle,
      ...(servicename ? { servicename } : {}),
      ...(provider ? { provider } : {}),
      ...(users ? { users } : {}),
      ...(assignments ? { assignments } : {}),
      ...(images ? { images } : {}),
      ...(image_album ? { image_album } : {}),
      ...(documents ? { documents } : {}),
    };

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

  async transferProvider(resourceId: string, newProviderId: string): Promise<any> {
    const url = `${BASE}/${resourceId}/transfer-provider`;
    console.log('[transferProvider] URL:', url, 'body:', { newProviderId });
    const response = await apiClient.post(url, { newProviderId });
    console.log('[transferProvider] response:', response.status, response.data);
    return response.data;
  }

  async listResource(resourceId: string, data: any): Promise<any> {
    const response = await apiClient.post(`/api/v1/resources/${resourceId}/list`, data);
    return response.data;
  }

  async updateListing(resourceId: string, data: any): Promise<any> {
    const response = await apiClient.patch(`/api/v1/resources/${resourceId}/listing`, data);
    return response.data;
  }

  async unlistResource(resourceId: string): Promise<any> {
    const response = await apiClient.delete(`/api/v1/resources/${resourceId}/listing`);
    return response.data;
  }

  async createTransaction(data: any): Promise<any> {
    const response = await apiClient.post(`${BASE}/transactions`, data);
    return response.data;
  }

  async actOnAvailableItem(resourceId: string, itemIndex: number, action: 'sell' | 'reserve', buyerId: string, quantity = 1, saleAmount?: number): Promise<any> {
    const response = await apiClient.patch(`/api/v1/resources/${resourceId}/listing`, {
      [`${action}_available_item_index`]: itemIndex,
      buyer_id: buyerId,
      quantity,
      ...(saleAmount !== undefined ? { sale_amount: saleAmount } : {}),
    });
    return response.data;
  }

  async updateTransaction(transactionId: string, data: any): Promise<any> {
    const response = await apiClient.patch(`/api/v1/resources/transactions/${transactionId}`, data);
    return response.data;
  }

  async updateTransactionGroupAmounts(transactionId: string, cellUpdate: { soldQuantity?: number; reservedQuantity?: number; notes?: string }): Promise<any> {
    const response = await apiClient.patch(`/api/v1/resources/transactions/${transactionId}`, {
      action: 'update_group_cell',
      ...(cellUpdate.soldQuantity !== undefined ? { sold_quantity: cellUpdate.soldQuantity } : {}),
      ...(cellUpdate.reservedQuantity !== undefined ? { reserved_quantity: cellUpdate.reservedQuantity } : {}),
      ...(cellUpdate.notes !== undefined ? { notes: cellUpdate.notes } : {}),
    });
    return response.data;
  }

  async deleteTransaction(transactionId: string): Promise<any> {
    // Use the already registered transaction PATCH gateway route for compatibility with running gateways.
    const response = await apiClient.patch(`/api/v1/resources/transactions/${transactionId}`, { action: 'delete' });
    return response.data;
  }

  async updateTransactionBuyerMasking(transactionId: string, buyerMasking: 'public' | 'private' | 'pending' | 'rejected'): Promise<any> {
    const response = await apiClient.patch(`/api/v1/resources/transactions/${transactionId}`, {
      action: 'update_buyer_masking',
      buyer_masking: buyerMasking,
    });
    return response.data;
  }

  async getTransactions(resourceId: string, filters?: any): Promise<any> {
    const response = await apiClient.get(`/api/v1/resources/${resourceId}/transactions`, { params: filters });
    return Array.isArray(response.data) ? response.data : response.data?.data || [];
  }

  async getMarketplaceListings(filters?: any): Promise<any> {
    const response = await apiClient.get('/api/v1/marketplace/listings', { params: filters });
    return response.data;
  }

  async getMyTransactions(filters?: any): Promise<any> {
    const response = await apiClient.get('/api/v1/users/me/transactions', { params: filters });
    return response.data;
  }
}

export default new ResourceService();
