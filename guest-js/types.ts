import type { UnlistenFn } from '@tauri-apps/api/event';


/**
 * Represents the state of a download operation. Enum values are camel-cased to match the
 * Rust and mobile plugin implementations.
 */
export enum DownloadStatus {
   // TODO: @velocitysystems: NotCreated and Created probably now need better names that
   // accurately represent what's happening/not-happening-yet on the mobile/native layer.
   //
   // It's not clear what "Created" actually means in terms of the native/mobile layer,
   // and adding "NotCreated" makes it even muddier since it kind of sounds like an error
   // state.
   //
   // For example, maybe "NotCreated" should be something like "Unsaved" or
   // "NotPersistedYet", and "Created" should be "Saved" or "Persisted"?
   NotCreated = 'notCreated',
   Created = 'created',
   // END TODO
   InProgress = 'inProgress',
   Paused = 'paused',
   Cancelled = 'cancelled',
   Completed = 'completed',
   Unknown = 'unknown',
}

export enum DownloadAction {
   Create = 'create',
   Start = 'start',
   Resume = 'resume',
   Cancel = 'cancel',
   Pause = 'pause',
   Listen = 'listen',
}

export interface DownloadState<S extends DownloadStatus> {
   key: string;
   url: string;
   path: string;
   progress: number;
   status: S;
}

export interface DownloadActionResponse<A extends DownloadAction = DownloadAction> {
   download: DownloadWithAnyStatus;
   expectedStatus: ExpectedStatusesForAction<A>;
   isExpectedStatus: boolean;
   error?: Error;
}

export interface AllDownloadActions {

   /**
    * Listen for changes to the download state. To avoid memory leaks, the `unlisten`
    * function returned by the promise should be called when no longer required.
    *
    * @param onChanged Callback function invoked when the download has changed.
    * @returns A promise with a function to remove the download listener.
    *
    * @example
    * ```ts
    * const unlisten = await download.listen((updatedDownload) => {
    *   console.log('Download:', updatedDownload);
    *   if (updatedDownload.status === DownloadStatus.PAUSED) {
    *     updatedDownload.resume(); // TypeScript knows this is valid
    *   }
    * });
    *
    * // To stop listening
    * unlisten();
    * ```
    */
   [DownloadAction.Listen]: (listener: (download: DownloadWithAnyStatus) => void) => Promise<UnlistenFn>;
   [DownloadAction.Create]: () => Promise<DownloadActionResponse<DownloadAction.Create>>;
   [DownloadAction.Start]: () => Promise<DownloadActionResponse<DownloadAction.Start>>;
   [DownloadAction.Resume]: () => Promise<DownloadActionResponse<DownloadAction.Resume>>;
   [DownloadAction.Cancel]: () => Promise<DownloadActionResponse<DownloadAction.Cancel>>;
   [DownloadAction.Pause]: () => Promise<DownloadActionResponse<DownloadAction.Pause>>;
}

// Only these actions are allowed for each given DownloadStatus:
export const allowedActions = {
   [DownloadStatus.NotCreated]: [
      DownloadAction.Create,
      DownloadAction.Start,
   ],
   [DownloadStatus.Created]: [
      DownloadAction.Listen,
      DownloadAction.Start,
      DownloadAction.Cancel,
   ],
   [DownloadStatus.InProgress]: [
      DownloadAction.Listen,
      DownloadAction.Pause,
   ],
   [DownloadStatus.Paused]: [
      DownloadAction.Listen,
      DownloadAction.Resume,
      DownloadAction.Cancel,
   ],
   [DownloadStatus.Completed]: [],
   [DownloadStatus.Cancelled]: [],
   [DownloadStatus.Unknown]: [
      DownloadAction.Listen,
   ],
} satisfies Record<DownloadStatus, DownloadAction[] | []>;

export const expectedStatusesForAction = {
   [DownloadAction.Create]: [ DownloadStatus.Created ],
   [DownloadAction.Start]: [ DownloadStatus.InProgress ],
   [DownloadAction.Cancel]: [ DownloadStatus.Cancelled ],
   [DownloadAction.Pause]: [ DownloadStatus.Paused ],
   [DownloadAction.Resume]: [ DownloadStatus.Paused ],
   // Everything but "unknown" is valid:
   [DownloadAction.Listen]: [
      DownloadStatus.Cancelled,
      DownloadStatus.Created,
      DownloadStatus.Completed,
      DownloadStatus.InProgress,
      DownloadStatus.NotCreated,
      DownloadStatus.Paused,
   ],
} satisfies Record<DownloadAction, DownloadStatus[] | []>;

type ActionsFns<S extends DownloadStatus> = Pick<AllDownloadActions, typeof allowedActions[S][number]>;
type AllowedActionsForStatus<S extends DownloadStatus> = ActionsFns<S> extends never ? object : ActionsFns<S>;

export type Download<S extends DownloadStatus> = DownloadState<S> & AllowedActionsForStatus<S>;

/**
 * Union type representing a download in any status.
 *
 * To narrow the type to a more specific Download status, use either
 * {@link hasAction `hasAction`} or the `status` field as a discriminator.
 *
 * @example
 * ```ts
 * if (hasAction(download, DownloadAction.Start)) {
 *    await download.start();
 * }
 *
 * // Or:
 * if (download.status === DownloadStatus.Created) {
 *   await download.start(); // TypeScript knows start() is available
 * }
 * ```
 */
export type DownloadWithAnyStatus = { [T in DownloadStatus]: Download<T> }[DownloadStatus];

export type ExpectedStatusesForAction<A extends DownloadAction> = (typeof expectedStatusesForAction)[A][number];
export type UnexpectedStatusesForAction<A extends DownloadAction> = Exclude<DownloadStatus, ExpectedStatusesForAction<A>>;

export type ExpectedStatesForAction<A extends DownloadAction> = Extract<DownloadWithAnyStatus, Pick<AllDownloadActions, A>>;
export type UnexpectedStatesForAction<A extends DownloadAction> = Exclude<DownloadWithAnyStatus, ExpectedStatesForAction<A>>;

type DownloadsWithAction<A extends DownloadAction> = Extract<DownloadWithAnyStatus, Pick<AllDownloadActions, A>>;

export function hasAction<A extends DownloadAction>(download: DownloadWithAnyStatus, actionName: A): download is DownloadsWithAction<A> {
   return (allowedActions[download.status] as DownloadAction[]).includes(actionName);
}

/**
 * @returns `true` if the download is in a state that does not allow any further actions,
 * i.e. it is completed or cancelled
 */
export function hasAnyValidActions(download: DownloadWithAnyStatus): download is Exclude<DownloadWithAnyStatus, DownloadStatus.Completed | DownloadStatus.Cancelled> {
   return download.status === DownloadStatus.Completed || download.status === DownloadStatus.Cancelled;
}
