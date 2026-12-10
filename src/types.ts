export type Language = 'en' | 'ml';

export type AccessRole = 'owner' | 'admin' | 'scanner';
export type SharedRole = 'admin' | 'scanner';

export interface ProgramConfig {
  name: string;
  nameMl: string;
  date: string;
  dateMl: string;
  venue: string;
  venueMl: string;
  defaultLanguage: Language;
  registrationOpen: boolean;
  coverImageUrl: string | null;
}

export interface StudentRegistrationInput {
  name: string;
  phone: string;
  studentClass: string;
  institution: string;
  place: string;
}

export interface TicketRecord {
  id: string;
  ticketNumber: string;
  qrToken: string;
  name: string;
  phone: string;
  studentClass: string;
  institution: string;
  place: string;
  checkedIn: boolean;
  checkedInAt: string | null;
  checkedInBy?: string;
  createdAt: string;
}

export interface AdminAuthStatus {
  needsSetup: boolean;
  envConfigured: boolean;
}

export interface AdminSession {
  token?: string;
  uid?: string;
  username: string;
  email: string;
  displayName?: string;
  role: AccessRole;
}

export interface SharedEmailAccount {
  id: string;
  email: string;
  role: AccessRole;
  label: string;
  addedBy: string;
  createdAt: string;
}

export interface SharedUserAccount {
  id: number;
  username: string;
  role: AccessRole;
  label: string;
  addedBy: string;
  createdAt: string;
}

export interface AdminStats {
  total: number;
  attended: number;
  pending: number;
}

export interface CheckInResult {
  status: 'checked_in' | 'already_checked_in' | 'invalid';
  registration?: TicketRecord;
  message?: string;
}
