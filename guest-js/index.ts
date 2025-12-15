import { invoke } from '@tauri-apps/api/core';
import { DownloadState, DownloadStatus, DownloadWithAnyStatus } from './types';
import { createDownload } from './actions';


/**
 * @returns The list of download operations
 */
export async function list(): Promise<DownloadWithAnyStatus[]> {
   return (await invoke<DownloadState<DownloadStatus>[]>('plugin:download|list'))
      .map((item) => { return createDownload(item); });
}

/**
 * @param key The download identifier
 * @returns The download operation
 */
export async function get(key: string, url: string, path: string): Promise<DownloadWithAnyStatus> {
   const download = await invoke<DownloadState<DownloadStatus> | undefined>('plugin:download|get', { key });

   if (download) {
      return createDownload(download);
   }

   return createDownload({ key, url, path, progress: 0, status: DownloadStatus.NotCreated });
}

export * from './types';
