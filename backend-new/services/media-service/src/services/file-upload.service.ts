import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';
import { MediaFile, UploadOptions, MediaMetadata, ValidationResult } from '../types/media.types';
import MediaRepository from '../repositories/media.repository';
import { getDatabase } from '@shared/database/connection';

class FileUploadService {
  private uploadDir: string;
  private baseUrl: string;
  private db: ReturnType<typeof getDatabase>;

  constructor(db?: ReturnType<typeof getDatabase>) {
    this.db = db || getDatabase();
    this.uploadDir = process.env.MEDIA_UPLOAD_DIR || './uploads';
    this.baseUrl = process.env.MEDIA_BASE_URL || 'http://localhost:3003/media';
    this.ensureUploadDir();
  }

  private async ensureUploadDir(): Promise<void> {
    try {
      await fs.access(this.uploadDir);
    } catch {
      try {
        await fs.mkdir(this.uploadDir, { recursive: true });
        console.log(`Created upload directory: ${this.uploadDir}`);
      } catch (mkdirError) {
        console.error(`Failed to create upload directory ${this.uploadDir}:`, mkdirError);
        throw mkdirError;
      }
    }
  }

  private generateFileName(originalName: string): string {
    const ext = path.extname(originalName);
    const randomName = crypto.randomBytes(16).toString('hex');
    return `${randomName}${ext}`;
  }

  private sanitizeFolder(folder: string): string {
    const sanitized = folder.replace(/\.\./g, '').trim();
    if (!sanitized || sanitized.includes('..')) {
      throw new Error('Invalid folder name');
    }
    const normalized = sanitized.replace(/\\/g, '/').replace(/\/+/g, '/').replace(/^\//, '').replace(/\/$/, '');
    if (!normalized) {
      throw new Error('Invalid folder name');
    }
    return normalized;
  }

  private generateFilePath(fileName: string, folder?: string): string {
    if (folder) {
      const sanitizedFolder = this.sanitizeFolder(folder);
      return path.join(this.uploadDir, sanitizedFolder, fileName);
    }
    return path.join(this.uploadDir, fileName);
  }

  private getFileType(mimeType: string): 'image' | 'video' | 'document' | 'audio' | 'other' {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType.includes('pdf') || mimeType.includes('document') || mimeType.includes('text')) return 'document';
    return 'other';
  }

  private async getFileMetadata(filePath: string, mimeType: string): Promise<MediaMetadata> {
    const metadata: MediaMetadata = {};

    try {
      const stats = await fs.stat(filePath);
      metadata.custom = { fileSize: stats.size };

      if (mimeType.startsWith('image/')) {
        metadata.format = mimeType.split('/')[1];
      }

      if (mimeType.startsWith('video/')) {
        metadata.format = mimeType.split('/')[1];
      }

      if (mimeType.startsWith('audio/')) {
        metadata.format = mimeType.split('/')[1];
      }
    } catch (error) {
      console.error('Error extracting metadata:', error);
    }

    return metadata;
  }

  async validateFile(
    file: Buffer,
    originalName: string,
    mimeType: string,
    options: UploadOptions = {}
  ): Promise<ValidationResult> {
    const maxFileSize = options.max_file_size || 50 * 1024 * 1024;
    const allowedMimeTypes = options.allowed_mime_types || [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/svg+xml',
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'audio/mpeg',
      'audio/wav',
      'application/pdf',
      'text/plain',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    const allowedExtensions = options.allowed_extensions || [
      '.jpg', '.jpeg', '.png', '.gif', '.webp',
      '.mp4', '.webm', '.mov',
      '.mp3', '.wav',
      '.pdf', '.txt', '.doc', '.docx'
    ];

    if (file.length > maxFileSize) {
      return {
        valid: false,
        error: `File size exceeds maximum allowed size of ${maxFileSize} bytes`
      };
    }

    if (!allowedMimeTypes.includes(mimeType)) {
      return {
        valid: false,
        error: `MIME type ${mimeType} is not allowed`
      };
    }

    const ext = path.extname(originalName).toLowerCase();
    if (!allowedExtensions.includes(ext)) {
      return {
        valid: false,
        error: `File extension ${ext} is not allowed`
      };
    }

    return {
      valid: true,
      file_size: file.length,
      mime_type: mimeType
    };
  }

  async uploadFile(
    file: Buffer,
    originalName: string,
    mimeType: string,
    uploadedBy: string,
    options: UploadOptions = {}
  ): Promise<MediaFile> {
    const validation = await this.validateFile(file, originalName, mimeType, options);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    const fileName = this.generateFileName(originalName);
    const folder = options.folder;
    const sanitizedFolder = folder ? this.sanitizeFolder(folder) : undefined;
    const filePath = this.generateFilePath(fileName, sanitizedFolder);

    if (sanitizedFolder) {
      const folderPath = path.join(this.uploadDir, sanitizedFolder);
      try {
        await fs.mkdir(folderPath, { recursive: true });
      } catch (err) {
        console.error(`Failed to create folder ${folderPath}:`, err);
        throw new Error(`Failed to create upload folder: ${sanitizedFolder}`);
      }
    }

    await fs.writeFile(filePath, file);

    const metadata = await this.getFileMetadata(filePath, mimeType);

    const relativePath = sanitizedFolder ? `${sanitizedFolder}/${fileName}` : fileName;
    const fileUrl = `${this.baseUrl}/${relativePath}`;

    const mediaRepository = new MediaRepository(this.db);
    const mediaFile = await mediaRepository.create({
      original_name: originalName,
      file_name: fileName,
      mime_type: mimeType,
      file_size: file.length,
      file_type: this.getFileType(mimeType),
      storage_type: options.storage_type || 'local',
      file_path: filePath,
      file_url: fileUrl,
      metadata,
      uploaded_by: uploadedBy,
      project_id: options.project_id,
      activity_id: options.activity_id,
      resource_id: options.resource_id,
      folder: sanitizedFolder,
      is_public: options.is_public || false
    });

    if (options.generate_thumbnail || options.compress_image) {
      await mediaRepository.addToProcessingQueue(mediaFile.id, 'generate_thumbnail', {
        width: options.generate_thumbnail ? 200 : undefined,
        height: options.generate_thumbnail ? 200 : undefined
      });
    }

    return mediaFile;
  }

  async deleteFile(filePath: string): Promise<boolean> {
    try {
      await fs.unlink(filePath);
      return true;
    } catch (error) {
      console.error('Error deleting file:', error);
      return false;
    }
  }

  async getFile(filePath: string): Promise<Buffer | null> {
    try {
      return await fs.readFile(filePath);
    } catch (error) {
      console.error('Error reading file:', error);
      return null;
    }
  }

  async fileExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  getUploadDir(): string {
    return this.uploadDir;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }
}

export default FileUploadService;
