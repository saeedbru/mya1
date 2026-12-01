import { Router } from 'express';
import multer from 'multer';
import { MediaController } from '../controllers/media.controller';
import authMiddleware from '../middleware/auth.middleware';
import fileValidationMiddleware from '../middleware/file-validation.middleware';
import { validate, validateParams, validateQuery } from '@shared/middleware/validation.middleware';
import {
  uploadFileSchema,
  processImageSchema,
  processVideoSchema,
  generateThumbnailSchema,
  idParamSchema,
  getPresignedUrlSchema,
  batchProcessSchema,
  updateFileSchema
} from '../validators/media.validator';

const createRoutes = (controller: MediaController) => {
  const router = Router();

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 50 * 1024 * 1024 // 50MB
    }
  });

  router.get('/health', controller.healthCheck.bind(controller));

  router.post(
    '/upload',
    authMiddleware.authenticate(),
    upload.single('file'),
    fileValidationMiddleware.validateFile(),
    validate(uploadFileSchema),
    controller.uploadFile.bind(controller)
  );

  router.post(
    '/upload/image',
    authMiddleware.authenticate(),
    upload.single('file'),
    fileValidationMiddleware.validateImage(),
    validate(uploadFileSchema),
    controller.uploadFile.bind(controller)
  );

  router.post(
    '/upload/video',
    authMiddleware.authenticate(),
    upload.single('file'),
    fileValidationMiddleware.validateVideo(),
    validate(uploadFileSchema),
    controller.uploadFile.bind(controller)
  );

  router.post(
    '/upload/document',
    authMiddleware.authenticate(),
    upload.single('file'),
    fileValidationMiddleware.validateDocument(),
    validate(uploadFileSchema),
    controller.uploadFile.bind(controller)
  );

  router.get(
    '/media/:id',
    validateParams(idParamSchema),
    controller.getFile.bind(controller)
  );

  router.delete(
    '/media/:id',
    authMiddleware.authenticate(),
    validateParams(idParamSchema),
    controller.deleteFile.bind(controller)
  );

  router.post(
    '/media/:id/process/image',
    authMiddleware.authenticate(),
    validateParams(idParamSchema),
    validate(processImageSchema),
    controller.processImage.bind(controller)
  );

  router.post(
    '/media/:id/process/video',
    authMiddleware.authenticate(),
    validateParams(idParamSchema),
    validate(processVideoSchema),
    controller.processVideo.bind(controller)
  );

  router.post(
    '/media/:id/thumbnail',
    authMiddleware.authenticate(),
    validateParams(idParamSchema),
    validateQuery(generateThumbnailSchema),
    controller.generateThumbnail.bind(controller)
  );

  router.get(
    '/media/:id/presigned-url',
    authMiddleware.authenticate(),
    validateParams(idParamSchema),
    validateQuery(getPresignedUrlSchema),
    controller.getPresignedUrl.bind(controller)
  );

  router.post(
    '/presigned-upload-url',
    authMiddleware.authenticate(),
    controller.getPresignedUploadUrl.bind(controller)
  );

  router.get(
    '/stats',
    authMiddleware.authenticate(),
    controller.getMediaStats.bind(controller)
  );

  router.post(
    '/batch-process',
    authMiddleware.authenticate(),
    validate(batchProcessSchema),
    controller.processImage.bind(controller)
  );

  router.patch(
    '/media/:id',
    authMiddleware.authenticate(),
    validateParams(idParamSchema),
    validate(updateFileSchema),
    controller.getFile.bind(controller)
  );

  return router;
};

export default createRoutes;
