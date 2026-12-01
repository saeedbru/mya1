import { exec } from 'child_process';
import { promisify } from 'util';
import { VideoProcessingOptions, MediaMetadata } from '../types/media.types';
import { promises as fs } from 'fs';

const execAsync = promisify(exec);

class VideoTranscodingService {
  async transcodeVideo(
    inputPath: string,
    outputPath: string,
    options: VideoProcessingOptions = {}
  ): Promise<MediaMetadata> {
    const metadata: MediaMetadata = {};

    try {
      const videoCodec = options.codec === 'h265' ? 'libx265' : 'libx264';
      const audioCodec = options.audio_codec === 'mp3' ? 'libmp3lame' : options.audio_codec === 'opus' ? 'libopus' : 'aac';
      const audioBitrate = options.audio_codec === 'mp3' ? '192k' : '128k';

      const crf = options.bitrate ? Math.max(18, Math.min(28, 51 - Math.floor(options.bitrate / 200))) : 23;

      let args = `-i "${inputPath}" -c:v ${videoCodec} -preset medium -crf ${crf}`;
      if (options.fps) {
        args += ` -r ${options.fps}`;
      }
      args += ` -c:a ${audioCodec} -b:a ${audioBitrate}`;

      let scale = '';
      if (options.resolution) {
        scale = `scale=${options.resolution.width}:${options.resolution.height}`;
      } else {
        scale = 'scale=1920:1080';
      }
      args += ` -vf "${scale}"`;
      args += ` -movflags +faststart "${outputPath}"`;

      const command = `ffmpeg -y ${args}`;
      console.log(`Transcoding video: ${command}`);
      await execAsync(command);

      const probeResult = await this.getVideoInfo(outputPath);
      Object.assign(metadata, probeResult);

      console.log(`Video transcoded: ${inputPath} -> ${outputPath}`);
    } catch (error) {
      console.error('Error transcoding video:', error);
      throw new Error('Video transcoding failed');
    }

    return metadata;
  }

  async generateVideoThumbnail(
    inputPath: string,
    outputPath: string,
    time: number = 5
  ): Promise<string> {
    try {
      const command = `ffmpeg -y -ss ${time} -i "${inputPath}" -vframes 1 "${outputPath}"`;
      console.log(`Generating video thumbnail: ${command}`);
      await execAsync(command);

      console.log(`Video thumbnail generated at ${time}s: ${outputPath}`);
      return outputPath;
    } catch (error) {
      console.error('Error generating video thumbnail:', error);
      throw new Error('Video thumbnail generation failed');
    }
  }

  async getVideoInfo(videoPath: string): Promise<MediaMetadata> {
    const metadata: MediaMetadata = {};

    try {
      const command = `ffprobe -v quiet -print_format json -show_format -show_streams "${videoPath}"`;
      const { stdout } = await execAsync(command);
      const probe = JSON.parse(stdout);

      const videoStream = probe.streams?.find((s: any) => s.codec_type === 'video');
      const audioStream = probe.streams?.find((s: any) => s.codec_type === 'audio');
      const format = probe.format;

      if (format) {
        metadata.duration = parseFloat(format.duration);
        metadata.bitrate = parseInt(format.bit_rate);
        metadata.custom = { ...metadata.custom, size: parseInt(format.size) };
        metadata.format = format.format_name;
      }

      if (videoStream) {
        metadata.width = videoStream.width;
        metadata.height = videoStream.height;
        metadata.fps = videoStream.r_frame_rate;
        metadata.has_video = true;
        metadata.custom = { ...metadata.custom, videoCodec: videoStream.codec_name };
      }

      if (audioStream) {
        metadata.has_audio = true;
        metadata.custom = { ...metadata.custom, audioCodec: audioStream.codec_name };
      }

      console.log(`Video info extracted: ${videoPath}`);
    } catch (error) {
      console.error('Error getting video info:', error);
    }

    return metadata;
  }

  async extractAudio(
    inputPath: string,
    outputPath: string,
    format: 'mp3' | 'wav' | 'aac' = 'mp3'
  ): Promise<void> {
    try {
      const codecMap: Record<string, string> = {
        'mp3': 'libmp3lame',
        'wav': 'pcm_s16le',
        'aac': 'aac'
      };

      const command = `ffmpeg -y -i "${inputPath}" -vn -acodec ${codecMap[format] || 'aac'} "${outputPath}"`;
      console.log(`Extracting audio to ${format}: ${command}`);
      await execAsync(command);

      console.log(`Audio extracted to ${format}: ${outputPath}`);
    } catch (error) {
      console.error('Error extracting audio:', error);
      throw new Error('Audio extraction failed');
    }
  }

  async optimizeVideo(
    inputPath: string,
    outputPath: string,
    targetSize: number
  ): Promise<number> {
    try {
      const originalStats = await fs.stat(inputPath);
      const originalSize = originalStats.size;
      console.log(`Optimizing video to target size: ${targetSize} MB`);

      const targetSizeBytes = targetSize * 1024 * 1024;
      const duration = await this.getVideoInfo(inputPath);
      const targetBitrate = Math.floor((targetSizeBytes * 8) / (duration.duration || 120));

      const command = `ffmpeg -y -i "${inputPath}" -c:v libx264 -preset medium -b:v ${targetBitrate} -c:a aac -b:a 128k "${outputPath}"`;
      await execAsync(command);

      const compressedStats = await fs.stat(outputPath);
      const compressedSize = compressedStats.size;
      const savings = ((originalSize - compressedSize) / originalSize) * 100;

      console.log(`Video optimized: ${originalSize} -> ${compressedSize} bytes (${savings.toFixed(1)}% savings)`);
      return compressedSize;
    } catch (error) {
      console.error('Error optimizing video:', error);
      throw new Error('Video optimization failed');
    }
  }

  async createGifFromVideo(
    inputPath: string,
    outputPath: string,
    startTime: number = 0,
    duration: number = 3,
    width: number = 320,
    fps: number = 10
  ): Promise<void> {
    try {
      const command = `ffmpeg -y -ss ${startTime} -t ${duration} -i "${inputPath}" -vf "scale=${width}:-1,fps=${fps}" "${outputPath}"`;
      console.log(`Creating GIF from video: ${command}`);
      await execAsync(command);

      console.log(`GIF created from video: ${outputPath} (start=${startTime}s, duration=${duration}s, width=${width}, fps=${fps})`);
    } catch (error) {
      console.error('Error creating GIF:', error);
      throw new Error('GIF creation failed');
    }
  }

  async trimVideo(
    inputPath: string,
    outputPath: string,
    startTime: number,
    duration: number
  ): Promise<void> {
    try {
      const command = `ffmpeg -y -ss ${startTime} -t ${duration} -i "${inputPath}" -c copy "${outputPath}"`;
      console.log(`Trimming video: ${command}`);
      await execAsync(command);

      console.log(`Video trimmed: ${startTime}s to ${startTime + duration}s`);
    } catch (error) {
      console.error('Error trimming video:', error);
      throw new Error('Video trim failed');
    }
  }

  async mergeVideos(
    inputPaths: string[],
    outputPath: string
  ): Promise<void> {
    try {
      const listPath = outputPath + '.txt';
      const listContent = inputPaths.map(p => `file '${p.replace(/\\/g, '/')}'`).join('\n');
      await fs.writeFile(listPath, listContent);

      const command = `ffmpeg -y -f concat -safe 0 -i "${listPath}" -c copy "${outputPath}"`;
      console.log(`Merging videos: ${command}`);
      await execAsync(command);

      await fs.unlink(listPath).catch(() => {});
      console.log(`Videos merged: ${inputPaths.length} files -> ${outputPath}`);
    } catch (error) {
      console.error('Error merging videos:', error);
      throw new Error('Video merge failed');
    }
  }

  async addWatermarkToVideo(
    inputPath: string,
    outputPath: string,
    watermarkPath: string,
    position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' = 'bottom-right'
  ): Promise<void> {
    try {
      const positionMap: Record<string, string> = {
        'top-left': '10:10',
        'top-right': 'main_w-overlay_w-10:10',
        'bottom-left': '10:main_h-overlay_h-10',
        'bottom-right': 'main_w-overlay_w-10:main_h-overlay_h-10'
      };

      const overlayPosition = positionMap[position] || 'main_w-overlay_w-10:main_h-overlay_h-10';
      const command = `ffmpeg -y -i "${inputPath}" -i "${watermarkPath}" -filter_complex "overlay=${overlayPosition}" "${outputPath}"`;
      console.log(`Adding watermark to video: ${command}`);
      await execAsync(command);

      console.log(`Watermark added to video from ${watermarkPath} at ${position}`);
    } catch (error) {
      console.error('Error adding watermark to video:', error);
      throw new Error('Video watermark addition failed');
    }
  }

  async convertToStreamingFormat(
    inputPath: string,
    outputPath: string,
    format: 'hls' | 'dash' = 'hls'
  ): Promise<void> {
    try {
      if (format === 'hls') {
        const command = `ffmpeg -y -i "${inputPath}" -c:v libx264 -c:a aac -f hls -hls_time 10 -hls_playlist_type vod "${outputPath}"`;
        console.log(`Converting to HLS: ${command}`);
        await execAsync(command);
      } else {
        const command = `ffmpeg -y -i "${inputPath}" -c:v libx264 -c:a aac -f dash "${outputPath}"`;
        console.log(`Converting to DASH: ${command}`);
        await execAsync(command);
      }

      console.log(`Video converted to ${format.toUpperCase()} streaming format: ${outputPath}`);
    } catch (error) {
      console.error('Error converting to streaming format:', error);
      throw new Error('Streaming format conversion failed');
    }
  }
}

export default VideoTranscodingService;
