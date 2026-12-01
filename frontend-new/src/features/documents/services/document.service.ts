import { apiClient } from '@/utils/api';
import { Document } from '../types/document.types';

class DocumentService {
  async getDocuments(entityType: string, entityId: string): Promise<Document[]> {
    const response = await apiClient.get(`/api/v1/${entityType}s/${entityId}/documents`);
    return response.data;
  }

  async uploadDocument(
    entityType: string,
    entityId: string,
    file: File,
    title: string,
    visibility: string = 'private',
    fileUrl?: string,
    description?: string
  ): Promise<Document> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    formData.append('visibility', visibility);
    if (fileUrl) {
      formData.append('file_url', fileUrl);
    }
    if (description) {
      formData.append('description', description);
    }

    const response = await apiClient.post(`/api/v1/${entityType}s/${entityId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async deleteDocument(documentId: string): Promise<void> {
    await apiClient.delete(`/api/v1/documents/${documentId}`);
  }

  async updateDocument(documentId: string, data: Partial<Document>): Promise<Document> {
    const response = await apiClient.put(`/api/v1/documents/${documentId}`, data);
    return response.data;
  }
}

export default new DocumentService();
