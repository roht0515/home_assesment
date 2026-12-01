import 'dotenv/config';

export type ContactMethod = 'Phone' | 'Text' | 'Email';

export interface Lead {
  firstName: string;
  lastName: string;
  email: string;
  postalCode: string;
  phone: string;
  contactMethod: ContactMethod;
  preferredTime?: 'Morning' | 'Afternoon' | 'Evening' | "I'm Flexible";
  preferredDays?: 'Monday-Friday' | 'Saturday-Sunday' | "I'm Flexible";
  consent: boolean;
  smsOptIn: boolean;
}

const candidateName = (process.env.CANDIDATE_NAME ?? 'Rodrigo Huanca').trim();
const domain = process.env.CANDIDATE_DOMAIN ?? 'example.com';

/**
 * Responsible-tester identity required by the brief: "QA Candidate – <your name>".
 * The form splits Name into First/Last, so "QA Candidate – Rodrigo Huanca" is sent as
 * First = "QA Candidate – Rodrigo", Last = "Huanca" (the en dash is accepted by the Name rule).
 */
const nameParts = candidateName.split(/\s+/);
export const CANDIDATE_LAST_NAME = nameParts.length > 1 ? nameParts.pop()! : 'Candidate';
export const CANDIDATE_FIRST_NAME = `QA Candidate – ${nameParts.join(' ')}`.trim();
export const CANDIDATE_FULL_NAME = `QA Candidate – ${candidateName}`;

/** Unique, clearly-fake but recognizable email (plus-addressing keeps it traceable). */
export function uniqueEmail(tag = 'pw'): string {
  return `qa.candidate+${tag}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@${domain}`;
}

/** A lead that passes every client-side rule. */
export function buildValidLead(overrides: Partial<Lead> = {}): Lead {
  return {
    firstName: CANDIDATE_FIRST_NAME,
    lastName: CANDIDATE_LAST_NAME,
    email: uniqueEmail(),
    postalCode: '80202',
    phone: '3035550100',
    contactMethod: 'Email',
    consent: true,
    smsOptIn: false,
    ...overrides,
  };
}

export const invalidEmails = ['foo@', 'foo.com', 'foo bar@example.com', 'foo@@example.com'] as const;

export const xssPayloads = [
  '<script>alert(1)</script>',
  '"><img src=x onerror=alert(1)>',
  '<svg/onload=alert(1)>',
] as const;

export const PREFERRED_TIME_OPTIONS = ['Morning', 'Afternoon', 'Evening', "I'm Flexible"];
export const PREFERRED_DAYS_OPTIONS = ['Monday-Friday', 'Saturday-Sunday', "I'm Flexible"];
