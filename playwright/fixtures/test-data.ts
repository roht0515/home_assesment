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

const candidate = process.env.CANDIDATE_NAME ?? 'Candidate';
const domain = process.env.CANDIDATE_DOMAIN ?? 'example.com';

/** Unique, clearly-fake but recognizable email (plus-addressing keeps it traceable). */
export function uniqueEmail(tag = 'pw'): string {
  return `qa.candidate+${tag}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@${domain}`;
}

/**
 * A lead that passes every client-side rule.
 * Note: the brief suggests 'QA Candidate – <name>' but the Name field rejects many symbols,
 * so first/last are kept to plain letters.
 */
export function buildValidLead(overrides: Partial<Lead> = {}): Lead {
  return {
    firstName: 'QA Candidate',
    lastName: candidate,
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
