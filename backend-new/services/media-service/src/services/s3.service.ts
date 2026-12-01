import { PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand, ListObjectsV2Command, CopyObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { S3Client } from '@aws-sdk/client-s3';

class S3Service {
  private client: S3Client | null = null;
  private bucket: string = '';
  private region: string = '';
  private cdnDomain: string = '';

  constructor() {
    this.initialize();
  }

  private initialize(): void {
    const bucket = process.env.S3_BUCKET || process.env.AWS_S3_BUCKET || '';
    const region = process.env.S3_REGION || process.env.AWS_REGION || 'us-east-1';
    const accessKeyId = process.env.S3_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID || '';
    const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY || process.env.AWS_SECRET_ACCESS_KEY || '';
    const cdnDomain = process.env.S3_CDN_DOMAIN || process.env.CDN_DOMAIN || '';

    if (bucket && accessKeyId && secretAccessKey) {
      this.client = new S3Client({
        region,
        credentials: {
          accessKeyId,
          secretAccessKey
        }
      });
      this.bucket = bucket;
      this.region = region;
      this.cdnDomain = cdnDomain;
      console.log('S3 client initialized');
    } else {
      console.log('S3 not configured, using local storage');
    }
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  async uploadFile(
    key: string,
    body: Buffer,
    contentType: string,
    metadata?: Record<string, string>
  ): Promise<string> {
    if (!this.client) {
      throw new Error('S3 client not configured');
    }

    try {
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        Metadata: metadata
      });

      await this.client.send(command);
      const url = this.getFileUrl(key);
      console.log(`File uploaded to S3: ${key}`);
      return url;
    } catch (error) {
      console.error('Error uploading to S3:', error);
      throw new Error('S3 upload failed');
    }
  }

  async downloadFile(key: string): Promise<Buffer | null> {
    if (!this.client) {
      throw new Error('S3 client not configured');
    }

    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key
      });

      const response = await this.client.send(command);
      const chunks: Uint8Array[] = [];

      if (response.Body) {
        const bodyStream = response.Body as AsyncIterable<Uint8Array>;
        for await (const chunk of bodyStream) {
          chunks.push(chunk);
        }
      }

      return Buffer.concat(chunks);
    } catch (error) {
      console.error('Error downloading from S3:', error);
      return null;
    }
  }

  async deleteFile(key: string): Promise<boolean> {
    if (!this.client) {
      throw new Error('S3 client not configured');
    }

    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key
      });

      await this.client.send(command);
      console.log(`File deleted from S3: ${key}`);
      return true;
    } catch (error) {
      console.error('Error deleting from S3:', error);
      return false;
    }
  }

  async fileExists(key: string): Promise<boolean> {
    if (!this.client) {
      return false;
    }

    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key
      });

      await this.client.send(command);
      return true;
    } catch (error) {
      return false;
    }
  }

  async listFiles(prefix: string = '', maxKeys: number = 1000): Promise<string[]> {
    if (!this.client) {
      return [];
    }

    try {
      const command = new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: prefix,
        MaxKeys: maxKeys
      });

      const response = await this.client.send(command);
      const files = response.Contents?.map(obj => obj.Key || '').filter(Boolean) || [];
      console.log(`Listed ${files.length} files from S3 with prefix: ${prefix}`);
      return files;
    } catch (error) {
      console.error('Error listing files from S3:', error);
      return [];
    }
  }

  getFileUrl(key: string): string {
    if (this.cdnDomain) {
      return `https://${this.cdnDomain}/${key}`;
    }
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
  }

  async getPresignedUrl(
    key: string,
    expiresIn: number = 3600
  ): Promise<string> {
    if (!this.client) {
      throw new Error('S3 client not configured');
    }

    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key
      });

      const url = await getSignedUrl(this.client, command, { expiresIn });
      console.log(`Presigned URL generated for ${key} (expires in ${expiresIn}s)`);
      return url;
    } catch (error) {
      console.error('Error generating presigned URL:', error);
      throw new Error('Presigned URL generation failed');
    }
  }

  async getPresignedUploadUrl(
    key: string,
    contentType: string,
    expiresIn: number = 3600
  ): Promise<string> {
    if (!this.client) {
      throw new Error('S3 client not configured');
    }

    try {
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType
      });

      const url = await getSignedUrl(this.client, command, { expiresIn });
      console.log(`Presigned upload URL generated for ${key} (expires in ${expiresIn}s)`);
      return url;
    } catch (error) {
      console.error('Error generating presigned upload URL:', error);
      throw new Error('Presigned upload URL generation failed');
    }
  }

  async copyFile(sourceKey: string, destinationKey: string): Promise<string> {
    if (!this.client) {
      throw new Error('S3 client not configured');
    }

    try {
      const command = new CopyObjectCommand({
        Bucket: this.bucket,
        Key: destinationKey,
        CopySource: `${this.bucket}/${sourceKey}`
      });

      await this.client.send(command);
      const url = this.getFileUrl(destinationKey);
      console.log(`File copied in S3: ${sourceKey} -> ${destinationKey}`);
      return url;
    } catch (error) {
      console.error('Error copying file in S3:', error);
      throw new Error('S3 copy failed');
    }
  }

  getBucket(): string {
    return this.bucket;
  }

  getRegion(): string {
    return this.region;
  }

  getCdnDomain(): string {
    return this.cdnDomain;
  }
}

export { S3Service };
export default S3Service;
