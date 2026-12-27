export type ManualKind = 'USER' | 'DEVELOPER';
export interface ManualDocument {
  PROGRAM_KEY: string;
  KIND: ManualKind;
  TITLE: string;
  CONTENT: string;
  VERSION: string;
  MODIFIED_AT: string;
  SOURCE: 'DEFAULT' | 'OVERRIDE' | 'NEW';
}
export interface ManualEntry {
  PROGRAM_KEY: string; KIND: ManualKind; TITLE: string; VERSION: string; MODIFIED_AT: string;
}
