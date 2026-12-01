import { Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';
import fs from 'fs/promises';
import FileUploadService from '../services/file-upload.service';
import ImageProcessingService from '../services/image-processing.service';
import VideoTranscodingService from '../services/video-transcoding.service';
import { S3Service } from '../services/s3.service';
import MediaRepository from '../repositories/media.repository';
import { ProcessingOptions, VideoProcessingOptions } from '../types/media.types';

class MediaController {
  private fileUploadService: FileUploadService;
  private imageProcessingService: ImageProcessingService;
  private videoTranscodingService: VideoTranscodingService;
  private s3Service: S3Service;
  private mediaRepository: MediaRepository;

  constructor(db: Pool) {
    this.fileUploadService = new FileUploadService(db);
    this.imageProcessingService = new ImageProcessingService();
    this.videoTranscodingService = new VideoTranscodingService();
    this.s3Service = new S3Service();
    this.mediaRepository = new MediaRepository(db);
  }

  async uploadFile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.userId;
      if (!userId) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Authentication required'
        });
        return;
      }

      if (!req.file) {
        res.status(400).json({
          error: 'NO_FILE',
          message: 'No file uploaded'
        });
        return;
      }

      const file = req.file as any;
      const body = (req as any).body || {};
      const options = {
        folder: body.folder,
        project_id: body.project_id,
        activity_id: body.activity_id,
        resource_id: body.resource_id,
        generate_thumbnail: body.generate_thumbnail === 'true',
        compress_image: body.compress_image === 'true',
        optimize_video: body.optimize_video === 'true',
        storage_type: body.storage_type || 'local',
        is_public: body.is_public === 'true'
      };

      console.log('Upload options:', {
        folder: options.folder,
        storage_type: options.storage_type,
        project_id: options.project_id,
        filename: file.originalname,
        mimetype: file.mimetype,
        size: file.size
      });

      const mediaFile = await this.fileUploadService.uploadFile(
        file.buffer,
        file.originalname,
        file.mimetype,
        userId,
        options
      );

      if (options.generate_thumbnail && mediaFile.file_type === 'image') {
        const thumbnailPath = mediaFile.file_path.replace(/\.[^.]+$/, '_thumb.jpg');
        await this.imageProcessingService.generateThumbnail(
          mediaFile.file_path,
          thumbnailPath,
          200,
          200
        );
        mediaFile.thumbnail_url = mediaFile.file_url.replace(/\.[^.]+$/, '_thumb.jpg');
      }

      res.status(201).json(mediaFile);
    } catch (error) {
      console.error('Upload error:', error);
      next(error);
    }
  }

  async getFile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const mediaFile = await this.mediaRepository.findById(id);

      if (!mediaFile) {
        res.status(404).json({
          error: 'NOT_FOUND',
          message: 'File not found'
        });
        return;
      }

      res.json(mediaFile);
    } catch (error) {
      next(error);
    }
  }

  async deleteFile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      const mediaFile = await this.mediaRepository.findById(id);
      if (!mediaFile) {
        res.status(404).json({
          error: 'NOT_FOUND',
          message: 'File not found'
        });
        return;
      }

      try {
        await fs.unlink(mediaFile.file_path);
      } catch (error) {
        console.error('Failed to delete physical file:', error);
      }

      if (mediaFile.storage_type === 's3' && this.s3Service.isConfigured()) {
        await this.s3Service.deleteFile(mediaFile.file_path);
      }

      await this.mediaRepository.delete(id);

      res.json({
        message: 'File deleted successfully',
        media_id: id
      });
    } catch (error) {
      next(error);
    }
  }

  async processImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const options: ProcessingOptions = req.body;

      const mediaFile = await this.mediaRepository.findById(id);
      if (!mediaFile) {
        res.status(404).json({
          error: 'NOT_FOUND',
          message: 'File not found'
        });
        return;
      }

      const outputPath = mediaFile.file_path.replace(/\.[^.]+$/, '_processed.jpg');
      const metadata = await this.imageProcessingService.processImage(
        mediaFile.file_path,
        outputPath,
        options
      );

      res.json({
        media_id: id,
        processed_url: mediaFile.file_url.replace(/\.[^.]+$/, '_processed.jpg'),
        metadata
      });
    } catch (error) {
      next(error);
    }
  }

  async processVideo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const options: VideoProcessingOptions = req.body;

      const mediaFile = await this.mediaRepository.findById(id);
      if (!mediaFile) {
        res.status(404).json({
          error: 'NOT_FOUND',
          message: 'File not found'
        });
        return;
      }

      const outputPath = mediaFile.file_path.replace(/\.[^.]+$/, '_processed.mp4');
      const metadata = await this.videoTranscodingService.transcodeVideo(
        mediaFile.file_path,
        outputPath,
        options
      );

      res.json({
        media_id: id,
        processed_url: mediaFile.file_url.replace(/\.[^.]+$/, '_processed.mp4'),
        metadata
      });
    } catch (error) {
      next(error);
    }
  }

  async generateThumbnail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const width = parseInt(req.query.width as string) || 200;
      const height = parseInt(req.query.height as string) || 200;

      const mediaFile = await this.mediaRepository.findById(id);
      if (!mediaFile) {
        res.status(404).json({
          error: 'NOT_FOUND',
          message: 'File not found'
        });
        return;
      }

      const outputPath = mediaFile.file_path.replace(/\.[^.]+$/, '_thumb.jpg');
      await this.imageProcessingService.generateThumbnail(
        mediaFile.file_path,
        outputPath,
        width,
        height
      );

      res.json({
        media_id: id,
        thumbnail_url: mediaFile.file_url.replace(/\.[^.]+$/, '_thumb.jpg'),
        width,
        height
      });
    } catch (error) {
      next(error);
    }
  }

  async getPresignedUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const expiresIn = parseInt(req.query.expires_in as string) || 3600;

      if (!this.s3Service.isConfigured()) {
        res.status(400).json({
          error: 'S3_NOT_CONFIGURED',
          message: 'S3 is not configured'
        });
        return;
      }

      const mediaFile = await this.mediaRepository.findById(id);
      if (!mediaFile) {
        res.status(404).json({
          error: 'NOT_FOUND',
          message: 'File not found'
        });
        return;
      }

      const presignedUrl = await this.s3Service.getPresignedUrl(mediaFile.file_path, expiresIn);

      res.json({
        media_id: id,
        presigned_url: presignedUrl,
        expires_in: expiresIn
      });
    } catch (error) {
      next(error);
    }
  }

  async getPresignedUploadUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { filename } = req.body;
      const contentType = req.body.content_type;
      const expiresIn = parseInt(req.body.expires_in as string) || 3600;

      if (!this.s3Service.isConfigured()) {
        res.status(400).json({
          error: 'S3_NOT_CONFIGURED',
          message: 'S3 is not configured'
        });
        return;
      }

      const key = `uploads/${Date.now()}_${filename}`;
      const presignedUrl = await this.s3Service.getPresignedUploadUrl(key, contentType, expiresIn);

      res.json({
        key,
        presigned_url: presignedUrl,
        expires_in: expiresIn
      });
    } catch (error) {
      next(error);
    }
  }

  async getMediaStats(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const stats = await this.mediaRepository.getStats();
      res.json(stats);
    } catch (error) {
      next(error);
    }
  }

  async healthCheck(_req: Request, res: Response): Promise<void> {
    const s3Configured = this.s3Service.isConfigured();
    const uploadDir = this.fileUploadService.getUploadDir();

    res.json({
      status: 'healthy',
      service: 'media-service',
      timestamp: new Date().toISOString(),
      storage: {
        type: s3Configured ? 's3' : 'local',
        s3_configured: s3Configured,
        upload_dir: uploadDir
      },
      features: {
        image_processing: true,
        video_transcoding: true,
        s3_storage: s3Configured
      }
    });
  }
}

export { MediaController };
export default MediaController;
