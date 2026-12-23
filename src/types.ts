export const ANSWERS = ['problem', 'not checked', 'ok'] as const;
export const AREAS = ['contact', 'privacy', 'phone', 'accessibility', 'search'] as const;
export const READ = ['yes', 'partly', 'no'] as const;

export type Answer = (typeof ANSWERS)[number];
export type Area = (typeof AREAS)[number];

/** What site-audit-cli prints with --json, format 1. */
export interface Finding { id: string; area: Area; answer: Answer; text: string; evidence: string[] }
export interface Audit {
  format: 1;
  url: string;
  finalUrl: string | null;
  at: string;
  read: (typeof READ)[number];
  why: string;
  findings: Finding[];
}

/** Something is wrong with what the program was given. The message is for the person who runs it. */
export class Refused extends Error {}
