import { z } from "zod";

export const SelectedAddOnSchema = z.object({
  addOnId: z.string().min(1),
  quantity: z.number().int().min(1).max(100),
});

export const SelectedServiceSchema = z.object({
  serviceId: z.string().min(1),
  tierKey: z.enum(["basic", "standard", "advanced"]),
  quantity: z.number().int().min(1).max(100),
  selectedAddOns: z.array(SelectedAddOnSchema).default([]),
  clientNote: z.string().max(400).optional(),
});

export const CustomerDetailsSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, "Please enter your name (at least 2 characters).")
    .max(120),
  businessName: z.string().trim().max(150).optional().or(z.literal("")),
  phone: z
    .string()
    .trim()
    .min(8, "Please enter a valid phone or WhatsApp number.")
    .max(25)
    .regex(/^[0-9+\-\s()]{8,25}$/, "Phone number should contain valid digits."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address or leave optional.")
    .max(150)
    .optional()
    .or(z.literal("")),
  projectType: z
    .string()
    .trim()
    .min(2, "Please choose or enter a project type.")
    .max(120),
  location: z
    .string()
    .trim()
    .min(2, "Please enter your city/location.")
    .max(120),
  additionalRequirements: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .or(z.literal("")),
});

export const QuotationSubmissionSchema = z.object({
  customer: CustomerDetailsSchema,
  selections: z
    .array(SelectedServiceSchema)
    .min(1, "Select at least one service before requesting a quotation."),
});

export const FeedbackSubmissionSchema = z.object({
  easeRating: z.enum(["very_easy", "mostly_clear", "needed_help"]),
  comment: z.string().trim().max(800).optional(),
});
