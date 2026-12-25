export type ContactField = "name" | "email" | "date" | "slot" | "message";

/** Field order on screen: the first invalid one receives focus on submit. */
export const CONTACT_FIELD_ORDER: ContactField[] = ["name", "email", "date", "slot", "message"];

export const CONTACT_FIELD_IDS: Record<ContactField, string> = {
  name: "cf-name",
  email: "cf-email",
  date: "cf-date",
  slot: "cf-slot",
  message: "cf-message",
};

export const CONTACT_FIELD_LABELS: Record<ContactField, string> = {
  name: "Full name",
  email: "Email",
  date: "Day",
  slot: "Time",
  message: "Message",
};

export interface ContactValidationInput {
  name: string;
  email: string;
  message: string;
  isMeeting: boolean;
  date: string;
  slot: string;
  /** The chosen slot is still free and bookable. */
  slotValid: boolean;
  /** The chosen day still has at least one free time. */
  hasSlots?: boolean;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateContact(f: ContactValidationInput): Partial<Record<ContactField, string>> {
  const errors: Partial<Record<ContactField, string>> = {};
  if (!f.name.trim()) errors.name = "Enter your name.";
  if (!f.email.trim()) errors.email = "Enter your email address.";
  else if (!EMAIL.test(f.email.trim())) errors.email = "Enter an email address like name@example.com.";
  if (f.isMeeting) {
    if (!f.date) errors.date = "Choose a day for the call.";
    else if (f.hasSlots === false) errors.date = "No free times left on this day. Choose another day.";
    else if (!f.slot) errors.slot = "Choose a time for the call.";
    else if (!f.slotValid) errors.slot = "That time is no longer available. Choose another.";
  }
  if (!f.message.trim()) errors.message = "Enter a message.";
  return errors;
}

export function firstInvalidField(errors: Partial<Record<ContactField, string>>): ContactField | undefined {
  return CONTACT_FIELD_ORDER.find((k) => errors[k]);
}
