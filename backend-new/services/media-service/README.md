# Media Service

The Media Service handles file uploads, image processing, video transcoding, and storage management for the platform.

## Features

- **File Upload**: Support for images, videos, documents, and audio files
- **Image Processing**: Resize, crop, compress, watermark, and format conversion
- **Video Transcoding**: Format conversion, resolution adjustment, thumbnail generation
- **Storage Options**: Local storage and AWS S3 integration
- **File Validation**: MIME type, file size, and extension validation
- **CDN Integration**: CloudFront CDN support for S3 files
- **Presigned URLs**: Secure temporary URLs for direct uploads/downloads
- **Batch Processing**: Process multiple files at once

## Architecture

```
Client → Media Service → Local Storage / S3
                   → Image Processing (Sharp)
                   → Video Transcoding (FFmpeg)
```

### Components

1. **File Upload Service**: Handles file uploads and validation
2. **Image Processing Service**: Image manipulation using Sharp
3. **Video Transcoding Service**: Video processing using FFmpeg
4. **S3 Service**: AWS S3 integration for cloud storage
5. **File Validation Middleware**: Validates uploaded files
6. **Media Controller**: HTTP request handlers
7. **Media Routes**: API endpoint definitions

## Configuration

### Environment Variables

```env
MEDIA_SERVICE_PORT=3003
MEDIA_UPLOAD_DIR=./uploads
MEDIA_BASE_URL=http://localhost:3003/media

# S3 Configuration (optional)
S3_BUCKET=your-bucket-name
S3_REGION=us-east-1
S3_ACCESS_KEY_ID=your-access-key
S3_SECRET_ACCESS_KEY=your-secret-key
S3_CDN_DOMAIN=your-cdn-domain.cloudfront.net

# JWT Secret for authentication
JWT_SECRET=your-secret-key

# CORS
CORS_ORIGIN=*
```

### Storage Configuration

The service supports two storage backends:

1. **Local Storage** (default): Files are stored in the local filesystem
2. **AWS S3**: Files are stored in S3 with optional CDN support

## Endpoints

### Health Check
- `GET /health` - Service health check and configuration info

### File Upload
- `POST /upload` - Upload any file (requires auth)
- `POST /upload/image` - Upload image with image-specific validation
- `POST /upload/video` - Upload video with video-specific validation
- `POST /upload/document` - Upload document with document-specific validation

### File Management
- `GET /media/:id` - Get file information
- `DELETE /media/:id` - Delete file (requires auth)

### Image Processing
- `POST /media/:id/process/image` - Process image (resize, crop, watermark, etc.)
- `POST /media/:id/thumbnail` - Generate thumbnail

### Video Processing
- `POST /media/:id/process/video` - Transcode video (format, resolution, bitrate)

### S3 Operations
- `GET /media/:id/presigned-url` - Get presigned URL for download
- `POST /presigned-upload-url` - Get presigned URL for upload

### Statistics
- `GET /stats` - Get media usage statistics (requires auth)

### Batch Operations
- `POST /batch-process` - Process multiple files at once

## Image Processing Options

### Resize
```json
{
  "resize": {
    "width": 800,
    "height": 600,
    "fit": "cover"
  }
}
```

### Crop
```json
{
  "crop": {
    "x": 100,
    "y": 100,
    "width": 400,
    "height": 400
  }
}
```

### Quality
```json
{
  "quality": 80
}
```

### Format Conversion
```json
{
  "format": "webp"
}
```

### Watermark
```json
{
  "watermark": {
    "text": "Copyright",
    "position": "bottom-right",
    "opacity": 0.5
  }
}
```

## Video Processing Options

### Format Conversion
```json
{
  "format": "mp4"
}
```

### Resolution
```json
{
  "resolution": {
    "width": 1920,
    "height": 1080
  }
}
```

### Bitrate
```json
{
  "bitrate": 5000000
}
```

### FPS
```json
{
  "fps": 30
}
```

### Codec
```json
{
  "codec": "h264",
  "audio_codec": "aac"
}
```

### Thumbnail Generation
```json
{
  "generate_thumbnail": true,
  "thumbnail_time": 5
}
```

## File Validation

### Default Limits
- Maximum file size: 50MB
- Allowed MIME types: Images, videos, documents, audio
- Allowed extensions: .jpg, .png, .gif, .mp4, .pdf, .doc, etc.

### Type-Specific Limits
- **Images**: 10MB max
- **Videos**: 500MB max
- **Audio**: 50MB max
- **Documents**: 25MB max

## Development

### Install Dependencies

```bash
cd media-service
npm install
```

### Install FFmpeg (for video processing)

**Ubuntu/Debian:**
```bash
sudo apt-get update
sudo apt-get install ffmpeg
```

**macOS:**
```bash
brew install ffmpeg
```

**Windows:**
Download from https://ffmpeg.org/download.html

### Run Tests

```bash
npm run test:media
```

### Start Service

```bash
npm run dev
```

The service will start on port 3003 by default.

## S3 Setup

### AWS Credentials

1. Create an S3 bucket
2. Create an IAM user with S3 access
3. Set environment variables:
   ```env
   S3_BUCKET=your-bucket-name
   S3_REGION=us-east-1
   S3_ACCESS_KEY_ID=your-access-key
   S3_SECRET_ACCESS_KEY=your-secret-key
   ```

### CDN Setup (Optional)

1. Create a CloudFront distribution
2. Set the origin to your S3 bucket
3. Set environment variable:
   ```env
   S3_CDN_DOMAIN=your-distribution.cloudfront.net
   ```

## Security

### Authentication
- JWT authentication required for upload, delete, and processing operations
- Role-based access control
- User context tracking

### File Validation
- MIME type validation
- File size limits
- Extension whitelist
- Content-type verification

### S3 Security
- Presigned URLs with expiration
- IAM role-based access
- Bucket policies
- Encryption at rest (S3 default)

## Performance

### Image Processing
- Uses Sharp library for high-performance image processing
- Streaming for large files
- Memory-efficient operations

### Video Processing
- Uses FFmpeg for video transcoding
- Hardware acceleration support (if available)
- Parallel processing for batch operations

### Storage
- Local storage for development
- S3 for production with CDN
- Automatic cleanup of temporary files

## Error Handling

The service provides consistent error responses:

```json
{
  "error": "ERROR_CODE",
  "message": "Error description",
  "requestId": "req_1234567890_abc123"
}
```

Common error codes:
- `NO_FILE` - No file uploaded
- `FILE_TOO_LARGE` - File exceeds size limit
- `INVALID_MIME_TYPE` - MIME type not allowed
- `INVALID_EXTENSION` - File extension not allowed
- `UNAUTHORIZED` - Authentication required
- `FORBIDDEN` - Insufficient permissions
- `S3_NOT_CONFIGURED` - S3 not configured
- `PROCESSING_FAILED` - Image/video processing failed

## Monitoring

### Health Check

Access `/health` for service status:

```json
{
  "status": "healthy",
  "service": "media-service",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "storage": {
    "type": "local",
    "s3_configured": false,
    "upload_dir": "./uploads"
  },
  "features": {
    "image_processing": true,
    "video_transcoding": true,
    "s3_storage": false
  }
}
```

### Statistics

Access `/stats` for usage statistics:

```json
{
  "total_files": 100,
  "total_size": 1073741824,
  "by_type": {
    "image": 50,
    "video": 20,
    "document": 25,
    "audio": 5
  },
  "uploads_today": 10,
  "uploads_this_week": 45,
  "uploads_this_month": 150
}
```

## Deployment

### Docker

```bash
docker build -t media-service .
docker run -p 3003:3003 media-service
```

### Docker Compose

```yaml
services:
  media-service:
    build: ./media-service
    ports:
      - "3003:3003"
    environment:
      - MEDIA_UPLOAD_DIR=/app/uploads
      - S3_BUCKET=${S3_BUCKET}
      - S3_REGION=${S3_REGION}
      - S3_ACCESS_KEY_ID=${S3_ACCESS_KEY_ID}
      - S3_SECRET_ACCESS_KEY=${S3_SECRET_ACCESS_KEY}
    volumes:
      - ./uploads:/app/uploads
```

## Troubleshooting

### FFmpeg Not Found

If video processing fails:

1. Verify FFmpeg is installed: `ffmpeg -version`
2. Check PATH includes FFmpeg
3. Reinstall FFmpeg if necessary

### S3 Upload Fails

If S3 uploads fail:

1. Verify credentials are correct
2. Check bucket permissions
3. Verify bucket exists
4. Check network connectivity

### File Size Limit

If files are rejected:

1. Check multer limits in configuration
2. Adjust `limits.fileSize` in multer config
3. Update validation middleware limits

### Image Processing Fails

If image processing fails:

1. Verify Sharp is installed correctly
2. Check file is a valid image
3. Verify sufficient disk space
4. Check file permissions

## Future Enhancements

- [ ] Database integration for file metadata
- [ ] Advanced video editing features
- [ ] Audio processing and editing
- [ ] Real-time processing status
- [ ] Webhook notifications
- [ ] File versioning
- [ ] Automatic backup
- [ ] Face detection and recognition
- [ ] Text extraction from images (OCR)
- [ ] Video analysis and tagging
