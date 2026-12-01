import { Request, Response, NextFunction } from 'express';
import { ValidationResult } from '../types/media.types';

class FileValidationMiddleware {
  private static MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
  private static ALLOWED_MIME_TYPES = [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/svg+xml',
    'video/mp4',
    'video/webm',
    'video/quicktime',
    'video/x-msvideo',
    'audio/mpeg',
    'audio/wav',
    'audio/ogg',
    'audio/x-m4a',
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ];

  private static ALLOWED_EXTENSIONS = [
    '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg',
    '.mp4', '.webm', '.mov', '.avi',
    '.mp3', '.wav', '.ogg', '.m4a',
    '.pdf', '.txt', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx'
  ];

  static validateFile(maxSize?: number, allowedMimeTypes?: string[], allowedExtensions?: string[]) {
    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.file) {
          res.status(400).json({
            error: 'NO_FILE',
            message: 'No file uploaded'
          });
          return;
        }

        const file = req.file as any;
        const maxFileSize = maxSize || this.MAX_FILE_SIZE;
        const mimeTypes = allowedMimeTypes || this.ALLOWED_MIME_TYPES;
        const extensions = allowedExtensions || this.ALLOWED_EXTENSIONS;

        // Check file size
        if (file.size > maxFileSize) {
          res.status(400).json({
            error: 'FILE_TOO_LARGE',
            message: `File size exceeds maximum allowed size of ${maxFileSize} bytes`,
            maxSize: maxFileSize,
            actualSize: file.size
          });
          return;
        }

        // Check MIME type
        if (!mimeTypes.includes(file.mimetype)) {
          res.status(400).json({
            error: 'INVALID_MIME_TYPE',
            message: `MIME type ${file.mimetype} is not allowed`,
            allowedTypes: mimeTypes
          });
          return;
        }

        // Check file extension
        const ext = this.getFileExtension(file.originalname);
        if (!extensions.includes(ext)) {
          res.status(400).json({
            error: 'INVALID_EXTENSION',
            message: `File extension ${ext} is not allowed`,
            allowedExtensions: extensions
          });
          return;
        }

        // Store validation result in request
        (req as any).fileValidation = {
          valid: true,
          fileSize: file.size,
          mimeType: file.mimetype,
          extension: ext
        };

        next();
      } catch (error) {
        console.error('File validation error:', error);
        res.status(500).json({
          error: 'VALIDATION_ERROR',
          message: 'File validation failed'
        });
      }
    };
  }

  static validateImage(maxSize?: number) {
    const imageMimeTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/svg+xml'
    ];
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'];
    return this.validateFile(maxSize || 10 * 1024 * 1024, imageMimeTypes, imageExtensions);
  }

  static validateVideo(maxSize?: number) {
    const videoMimeTypes = [
      'video/mp4',
      'video/webm',
      'video/quicktime',
      'video/x-msvideo'
    ];
    const videoExtensions = ['.mp4', '.webm', '.mov', '.avi'];
    return this.validateFile(maxSize || 500 * 1024 * 1024, videoMimeTypes, videoExtensions);
  }

  static validateAudio(maxSize?: number) {
    const audioMimeTypes = [
      'audio/mpeg',
      'audio/wav',
      'audio/ogg',
      'audio/x-m4a'
    ];
    const audioExtensions = ['.mp3', '.wav', '.ogg', '.m4a'];
    return this.validateFile(maxSize || 50 * 1024 * 1024, audioMimeTypes, audioExtensions);
  }

  static validateDocument(maxSize?: number) {
    const documentMimeTypes = [
      'application/pdf',
      'text/plain',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/svg+xml'
    ];
    const documentExtensions = ['.pdf', '.txt', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'];
    return this.validateFile(maxSize || 25 * 1024 * 1024, documentMimeTypes, documentExtensions);
  }

  private static getFileExtension(filename: string): string {
    const ext = filename.toLowerCase().split('.').pop();
    return ext ? `.${ext}` : '';
  }

  static async validateExistingFile(
    filePath: string,
    maxSize?: number
  ): Promise<ValidationResult> {
    try {
      const fs = await import('fs/promises');
      const stats = await fs.stat(filePath);

      if (maxSize && stats.size > maxSize) {
        return {
          valid: false,
          error: `File size exceeds maximum allowed size of ${maxSize} bytes`
        };
      }

      // MIME type detection would require additional libraries
      // For now, we'll just check file size

      return {
        valid: true,
        file_size: stats.size
      };
    } catch (error) {
      return {
        valid: false,
        error: 'File not found or inaccessible'
      };
    }
  }
}

export default FileValidationMiddleware;
