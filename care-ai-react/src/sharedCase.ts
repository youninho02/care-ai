// Explicit public projection. Never return a ConversationRecord from a share endpoint.
export interface SharedCase {
  state: 'ready' | 'preparing' | 'unavailable';
  expiresAt: string;
  reviewed: boolean;
  summary?: {
    narrative: string;
    groups: { group: string; statement: string; sources: number[] }[];
  };
  sources?: { turn: number; quote: string; amendments: string[] }[];
}
export interface CaseShareInfo { id: string; expiresAt: string }
