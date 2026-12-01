export interface MediaFile {
  id: string;
  original_name: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  file_type: 'image' | 'video' | 'document' | 'audio' | 'other';
  storage_type: 'local' | 's3';
  file_path: string;
  file_url: string;
  thumbnail_url?: string;
  cdn_url?: string;
  metadata: MediaMetadata;
  uploaded_by: string;
  project_id?: string;
  activity_id?: string;
  resource_id?: string;
  folder?: string;
  is_public?: boolean;
  created_at: string;
  updated_at: string;
  deleted_at?: string;
}

export interface MediaMetadata {
  width?: number;
  height?: number;
  duration?: number;
  format?: string;
  bitrate?: number;
  fps?: number;
  has_audio?: boolean;
  has_video?: boolean;
  exif?: any;
  custom?: Record<string, any>;
}

export interface UploadOptions {
  max_file_size?: number;
  allowed_mime_types?: string[];
  allowed_extensions?: string[];
  generate_thumbnail?: boolean;
  compress_image?: boolean;
  optimize_video?: boolean;
  storage_type?: 'local' | 's3';
  folder?: string;
  project_id?: string;
  activity_id?: string;
  resource_id?: string;
  is_public?: boolean;
}

export interface ProcessingOptions {
  resize?: {
    width?: number;
    height?: number;
    fit?: 'cover' | 'contain' | 'fill' | 'inside' | 'outside';
  };
  crop?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  quality?: number;
  format?: 'jpeg' | 'png' | 'webp' | 'gif';
  watermark?: {
    text?: string;
    image?: string;
    position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
    opacity?: number;
  };
}

export interface VideoProcessingOptions {
  format?: 'mp4' | 'webm' | 'mov' | 'avi';
  resolution?: {
    width: number;
    height: number;
  };
  bitrate?: number;
  fps?: number;
  codec?: 'h264' | 'h265' | 'vp8' | 'vp9';
  audio_codec?: 'aac' | 'mp3' | 'opus';
  thumbnail_time?: number;
  generate_thumbnail?: boolean;
}

export interface ProcessingJob {
  id: string;
  media_id: string;
  job_type: 'image' | 'video' | 'audio';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  options: ProcessingOptions | VideoProcessingOptions;
  progress: number;
  result_url?: string;
  error?: string;
  created_at: string;
  updated_at: string;
  completed_at?: string;
}

export interface MediaStats {
  total_files: number;
  total_size: number;
  by_type: Record<string, number>;
  by_format: Record<string, number>;
  uploads_today: number;
  uploads_this_week: number;
  uploads_this_month: number;
}

export interface StorageConfig {
  type: 'local' | 's3';
  local?: {
    upload_dir: string;
    base_url: string;
  };
  s3?: {
    bucket: string;
    region: string;
    access_key_id: string;
    secret_access_key: string;
    cdn_domain?: string;
  };
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  file_size?: number;
  mime_type?: string;
}

export interface UploadProgress {
  media_id: string;
  bytes_uploaded: number;
  total_bytes: number;
  percentage: number;
  status: 'uploading' | 'completed' | 'failed';
}

export interface S3UploadResult {
  key: string;
  url: string;
  size: number;
}

export interface ImageMetadata {
  width?: number;
  height?: number;
  format?: string;
  colorSpace?: string;
  channels?: number;
  depth?: number;
  density?: number;
  hasAlpha?: boolean;
  hasProfile?: boolean;
}

export interface VideoMetadata {
  duration?: number;
  bitrate?: number;
  size?: number;
  format?: string;
  videoCodec?: string;
  width?: number;
  height?: number;
  frameRate?: string;
}
