import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase Storage wrapper (service-role) for generated SOW documents.
 * Lazily ensures the bucket exists; returns signed URLs for download.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly bucket: string;
  private readonly client: SupabaseClient | null;
  private bucketReady = false;

  constructor(config: ConfigService) {
    const url = config.get<string>('supabase.url');
    const key = config.get<string>('supabase.serviceRoleKey');
    this.bucket = config.get<string>('supabase.sowBucket') ?? 'sow-docs';
    this.client =
      url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
    if (!this.client) {
      this.logger.warn('Supabase storage not configured — SOW upload disabled.');
    }
  }

  private assertClient(): SupabaseClient {
    if (!this.client) {
      throw new InternalServerErrorException(
        'Storage not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing)',
      );
    }
    return this.client;
  }

  private async ensureBucket(): Promise<void> {
    if (this.bucketReady) return;
    const client = this.assertClient();
    const { data } = await client.storage.getBucket(this.bucket);
    if (!data) {
      const { error } = await client.storage.createBucket(this.bucket, { public: false });
      // Ignore "already exists" races.
      if (error && !/exists/i.test(error.message)) {
        throw new InternalServerErrorException(`Bucket error: ${error.message}`);
      }
    }
    this.bucketReady = true;
  }

  async upload(path: string, body: Buffer, contentType: string): Promise<string> {
    await this.ensureBucket();
    const client = this.assertClient();
    const { error } = await client.storage
      .from(this.bucket)
      .upload(path, body, { contentType, upsert: true });
    if (error) throw new InternalServerErrorException(`Upload failed: ${error.message}`);
    return path;
  }

  async signedUrl(path: string, expiresIn = 3600): Promise<string> {
    const client = this.assertClient();
    const { data, error } = await client.storage
      .from(this.bucket)
      .createSignedUrl(path, expiresIn);
    if (error || !data) {
      throw new InternalServerErrorException(
        `Signed URL failed: ${error?.message ?? 'unknown'}`,
      );
    }
    return data.signedUrl;
  }
}
