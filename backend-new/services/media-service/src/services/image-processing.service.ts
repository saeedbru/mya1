import sharp from 'sharp';
import { promises as fs } from 'fs';
import path from 'path';
import { MediaMetadata, ProcessingOptions } from '../types/media.types';

class ImageProcessingService {
  async processImage(
    inputPath: string,
    outputPath: string,
    options: ProcessingOptions = {}
  ): Promise<MediaMetadata> {
    const metadata: MediaMetadata = {};

    try {
      let pipeline = sharp(inputPath);
      const info = await pipeline.metadata();

      if (options.resize) {
        pipeline = pipeline.resize(options.resize.width, options.resize.height, {
          fit: options.resize.fit || 'cover'
        });
        metadata.width = info.width;
        metadata.height = info.height;
      }

      if (options.crop) {
        pipeline = pipeline.extract({
          left: options.crop.x,
          top: options.crop.y,
          width: options.crop.width,
          height: options.crop.height
        });
      }

      if (options.quality) {
        if (options.format === 'png') {
          pipeline = pipeline.png({ compressionLevel: Math.max(0, Math.min(9, Math.floor((100 - options.quality) / 10))) });
        } else {
          pipeline = pipeline.jpeg({ quality: options.quality });
        }
      }

      if (options.format) {
        switch (options.format) {
          case 'jpeg':
            pipeline = pipeline.jpeg({ quality: options.quality || 80 });
            break;
          case 'png':
            pipeline = pipeline.png({ compressionLevel: 9 });
            break;
          case 'webp':
            pipeline = pipeline.webp({ quality: options.quality || 80 });
            break;
          case 'gif':
            pipeline = pipeline.gif();
            break;
        }
        metadata.format = options.format;
      }

      if (options.watermark) {
        if (options.watermark.text) {
          const svgWatermark = `<svg width="200" height="50"><text x="10" y="35" font-size="20" fill="white" opacity="${options.watermark.opacity || 0.5}">${options.watermark.text}</text></svg>`;
          const watermarkBuffer = Buffer.from(svgWatermark);
          const watermarkImage = await sharp(watermarkBuffer).png().toBuffer();

          const position = options.watermark.position || 'bottom-right';
          const overlay = sharp(watermarkImage).resize(Math.floor((info.width || 800) * 0.3));

          const positions: Record<string, { left: number; top: number }> = {
            'top-left': { left: 10, top: 10 },
            'top-right': { left: (info.width || 800) - 210, top: 10 },
            'bottom-left': { left: 10, top: (info.height || 600) - 60 },
            'bottom-right': { left: (info.width || 800) - 210, top: (info.height || 600) - 60 },
            'center': { left: Math.floor(((info.width || 800) - 200) / 2), top: Math.floor(((info.height || 600) - 50) / 2) }
          };

          pipeline = pipeline.composite([
            {
              input: await overlay.toBuffer(),
              top: positions[position]?.top || 10,
              left: positions[position]?.left || 10
            }
          ]);
        } else if (options.watermark.image) {
          const watermarkBuffer = await fs.readFile(options.watermark.image);
          pipeline = pipeline.composite([
            {
              input: watermarkBuffer,
              top: 10,
              left: 10
            }
          ]);
        }
      }

      await pipeline.toFile(outputPath);

      console.log(`Image processed: ${inputPath} -> ${outputPath}`);
    } catch (error) {
      console.error('Error processing image:', error);
      throw new Error('Image processing failed');
    }

    return metadata;
  }

  async generateThumbnail(
    inputPath: string,
    outputPath: string,
    width: number = 200,
    height: number = 200
  ): Promise<string> {
    try {
      await sharp(inputPath)
        .resize(width, height, { fit: 'cover' })
        .jpeg({ quality: 80 })
        .toFile(outputPath);

      console.log(`Thumbnail generated: ${outputPath} (${width}x${height})`);
      return outputPath;
    } catch (error) {
      console.error('Error generating thumbnail:', error);
      throw new Error('Thumbnail generation failed');
    }
  }

  async getImageInfo(imagePath: string): Promise<MediaMetadata> {
    const metadata: MediaMetadata = {};

    try {
      const info = await sharp(imagePath).metadata();
      metadata.width = info.width;
      metadata.height = info.height;
      metadata.format = info.format;
      metadata.custom = {
        colorSpace: info.space,
        channels: info.channels,
        depth: info.depth,
        density: info.density,
        hasAlpha: info.hasAlpha,
        hasProfile: info.hasProfile
      };

      console.log(`Image info extracted: ${imagePath}`);
    } catch (error) {
      console.error('Error getting image info:', error);
    }

    return metadata;
  }

  async convertFormat(
    inputPath: string,
    outputPath: string,
    format: 'jpeg' | 'png' | 'webp' | 'gif'
  ): Promise<void> {
    try {
      let pipeline = sharp(inputPath);

      switch (format) {
        case 'jpeg':
          pipeline = pipeline.jpeg({ quality: 80 });
          break;
        case 'png':
          pipeline = pipeline.png();
          break;
        case 'webp':
          pipeline = pipeline.webp({ quality: 80 });
          break;
        case 'gif':
          pipeline = pipeline.gif();
          break;
      }

      await pipeline.toFile(outputPath);
      console.log(`Image converted to ${format}: ${outputPath}`);
    } catch (error) {
      console.error('Error converting image format:', error);
      throw new Error('Image format conversion failed');
    }
  }

  async compressImage(
    inputPath: string,
    outputPath: string,
    quality: number = 80
  ): Promise<number> {
    try {
      const originalStats = await fs.stat(inputPath);
      const originalSize = originalStats.size;

      await sharp(inputPath)
        .jpeg({ quality, mozjpeg: true })
        .toFile(outputPath);

      const compressedStats = await fs.stat(outputPath);
      const compressedSize = compressedStats.size;
      const savings = ((originalSize - compressedSize) / originalSize) * 100;

      console.log(`Image compressed: ${originalSize} -> ${compressedSize} bytes (${savings.toFixed(1)}% savings)`);
      return compressedSize;
    } catch (error) {
      console.error('Error compressing image:', error);
      throw new Error('Image compression failed');
    }
  }

  async addWatermark(
    inputPath: string,
    outputPath: string,
    watermark: {
      text?: string;
      image?: string;
      position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
      opacity?: number;
    }
  ): Promise<void> {
    try {
      let pipeline = sharp(inputPath);
      const info = await pipeline.clone().metadata();
      const composites: sharp.OverlayOptions[] = [];

      if (watermark.text) {
        const svgWatermark = `<svg width="200" height="50"><text x="10" y="35" font-size="20" fill="white">${watermark.text}</text></svg>`;
        const watermarkBuffer = Buffer.from(svgWatermark);
        const watermarkImage = await sharp(watermarkBuffer).png().toBuffer();
        const overlay = sharp(watermarkImage).resize(Math.floor((info.width || 800) * 0.3));

      const position = watermark.position || 'bottom-right';
      const positions: Record<string, { left: number; top: number }> = {
        'top-left': { left: 10, top: 10 },
        'top-right': { left: (info.width || 800) - 210, top: 10 },
        'bottom-left': { left: 10, top: (info.height || 600) - 60 },
        'bottom-right': { left: (info.width || 800) - 210, top: (info.height || 600) - 60 },
        'center': { left: Math.floor(((info.width || 800) - 200) / 2), top: Math.floor(((info.height || 600) - 50) / 2) }
      };

      composites.push({
        input: await overlay.toBuffer(),
        top: positions[position]?.top || 10,
        left: positions[position]?.left || 10
      });
      } else if (watermark.image) {
        const watermarkBuffer = await fs.readFile(watermark.image);
        composites.push({
          input: watermarkBuffer,
          top: 10,
          left: 10
        });
      }

      if (composites.length > 0) {
        pipeline = pipeline.composite(composites);
      }

      await pipeline.toFile(outputPath);
      console.log(`Watermark added: ${watermark.text || 'image'} at ${watermark.position || 'bottom-right'}`);
    } catch (error) {
      console.error('Error adding watermark:', error);
      throw new Error('Watermark addition failed');
    }
  }

  async resizeImage(
    inputPath: string,
    outputPath: string,
    width: number,
    height: number,
    fit: 'cover' | 'contain' | 'fill' | 'inside' | 'outside' = 'cover'
  ): Promise<MediaMetadata> {
    const metadata: MediaMetadata = {
      width,
      height
    };

    try {
      await sharp(inputPath)
        .resize(width, height, { fit })
        .toFile(outputPath);

      console.log(`Image resized to ${width}x${height} (${fit})`);
    } catch (error) {
      console.error('Error resizing image:', error);
      throw new Error('Image resize failed');
    }

    return metadata;
  }

  async cropImage(
    inputPath: string,
    outputPath: string,
    x: number,
    y: number,
    width: number,
    height: number
  ): Promise<void> {
    try {
      await sharp(inputPath)
        .extract({ left: x, top: y, width, height })
        .toFile(outputPath);

      console.log(`Image cropped: x=${x}, y=${y}, w=${width}, h=${height}`);
    } catch (error) {
      console.error('Error cropping image:', error);
      throw new Error('Image crop failed');
    }
  }

  async batchProcess(
    inputPaths: string[],
    outputDir: string,
    options: ProcessingOptions = {}
  ): Promise<string[]> {
    const processedFiles: string[] = [];

    for (let i = 0; i < inputPaths.length; i++) {
      const inputPath = inputPaths[i];
      const ext = path.extname(inputPath);
      const outputPath = `${outputDir}/processed_${i}${options.format ? '.' + options.format : ext}`;

      try {
        await this.processImage(inputPath, outputPath, options);
        processedFiles.push(outputPath);
      } catch (error) {
        console.error(`Error processing ${inputPath}:`, error);
      }
    }

    console.log(`Batch processed ${processedFiles.length}/${inputPaths.length} files`);
    return processedFiles;
  }
}

export default ImageProcessingService;
