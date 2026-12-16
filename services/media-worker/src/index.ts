import fs from 'node:fs';
import path from 'node:path';
import type { VirtualOfficeDb } from '@virtual-office/shared-db';
import type { MediaJob, PendingAction } from '@virtual-office/shared-types';

export interface MediaPipelineCommands {
  autoEditorCmd: string[];
  fasterWhisperCmd: string[];
  ffmpegVerticalCmd: string[];
}

export function buildPipelineCommands(
  sourcePath: string,
  outputDir: string,
): MediaPipelineCommands {
  const stem = path.basename(sourcePath, path.extname(sourcePath));
  const cleanedPath = path.join(outputDir, `${stem}.cleaned.mp4`);
  const assPath = path.join(outputDir, `${stem}.ass`);
  const verticalPath = path.join(outputDir, `${stem}.vertical.mp4`);

  return {
    autoEditorCmd: ['auto-editor', sourcePath, '--output', cleanedPath],
    fasterWhisperCmd: [
      'faster-whisper',
      cleanedPath,
      '--output_format',
      'srt',
      '--output_dir',
      outputDir,
    ],
    ffmpegVerticalCmd: [
      'ffmpeg',
      '-y',
      '-i',
      cleanedPath,
      '-vf',
      `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,ass=${assPath}`,
      '-c:v',
      'libx264',
      '-c:a',
      'aac',
      verticalPath,
    ],
  };
}

export function scanMediaInbox(
  db: VirtualOfficeDb,
  inboxDir: string,
): MediaJob[] {
  if (!fs.existsSync(inboxDir)) {
    return [];
  }
  const existing = new Set(db.mediaJobs.list({ limit: 200 }).map((j) => j.sourcePath));
  const created: MediaJob[] = [];

  for (const entry of fs.readdirSync(inboxDir, { withFileTypes: true })) {
    if (!entry.isFile()) {
      continue;
    }
    const fullPath = path.join(inboxDir, entry.name);
    if (existing.has(fullPath)) {
      continue;
    }
    created.push(db.mediaJobs.create({ sourcePath: fullPath }));
  }

  return created;
}

export function queueMediaPublishApproval(
  db: VirtualOfficeDb,
  job: MediaJob,
  webhookUrl?: string,
): PendingAction {
  return db.pendingActions.create({
    actionType: 'media.publish_vertical_clip',
    sourceService: 'media-worker',
    title: `Publish vertical clip: ${path.basename(job.sourcePath)}`,
    summary: 'Rendered 9:16 vertical clip with burned .ass captions; awaiting HITL approval.',
    payload: {
      mediaJobId: job.id,
      outputVerticalPath: job.outputVerticalPath,
    },
    previewType: 'media',
    previewContent: job.outputVerticalPath ?? job.sourcePath,
    riskLevel: 'medium',
    callbackUrl: webhookUrl ?? null,
  });
}
