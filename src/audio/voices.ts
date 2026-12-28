export type VoicePriority = 'remote' | 'local' | 'danger';
/** Keep slots available for a local answer even in a crowd of distant swords. */
export const voiceLimit = (priority: VoicePriority) => priority === 'danger' ? 24 : priority === 'local' ? 20 : 12;
